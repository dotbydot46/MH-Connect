import { operations } from './operations.mjs';
import { validPrint,printEstimate } from '../../shop-logic.mjs';
const states = {
  received:'Device received',parts:'Waiting for parts',repairing:'Being repaired',
  ready:'Ready for collection',collected:'Collected'
};
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8',{fatal:true});
const hex = bytes => Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const random = n => crypto.getRandomValues(new Uint8Array(n));
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const merge = (a,b) => {
  const c = new Uint8Array(a.length + b.byteLength);
  c.set(a); c.set(new Uint8Array(b),a.length); return c;
};
const deny = status => { throw Object.assign(new Error('Rejected'),{status}); };
async function body(req, cap) {
  if (!req.body || Number(req.headers.get('content-length'))>cap) deny(413);
  const reader=req.body.getReader();
  let n=0;
  const chunks=[];
  while(true) {
    const {done,value}=await reader.read();
    if (done) break;
    if ((n+=value.length)>cap) { await reader.cancel(); deny(413); }
    chunks.push(value);
  }
  const data=new Uint8Array(n);
  let at=0;
  for(const chunk of chunks) {data.set(chunk,at);at+=chunk.length;}
  return data;
}
const parse = bytes => {try {return JSON.parse(dec.decode(bytes));} catch {deny(400);} };
async function encrypt(key,label,data) {
  const iv=random(12);
  return merge(iv,await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(label)},key,data));
}
async function decrypt(key,label,data) {
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),
    additionalData:enc.encode(label)},key,data.subarray(12)));
}
export function buildService({query,verify,inspect,now,origin='https://mhconnect.uk'}) {
  let cachedKey;
  async function vault() {
    if (cachedKey) return cachedKey;
    const [row]=await query("select decrypted_secret as k from vault.decrypted_secrets where name='mh_print_v1'");
    if (!/^[a-f0-9]{64}$/.test(row?.k)) deny(503);
    const bytes=Uint8Array.from(row.k.match(/../g),x=>parseInt(x,16));
    return cachedKey=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  }
  async function limit(scope,max) {
    const [row]=await query(`insert into mh.throttle(scope) values ($1)
      on conflict(scope,minute) do update set hits=mh.throttle.hits+1
      where mh.throttle.hits<$2 returning hits`,[scope,max]);
    if (!row) deny(429);
  }
  async function staff(req) {
    const token=req.headers.get('authorization')?.match(/^Bearer ([\w.-]{40,4096})$/)?.[1];
    if (!token) deny(401);
    const user=await verify(token);
    if (!user) deny(401);
    // Pin the verified account on first use. A replacement account must be approved again.
    const [row]=await query(`with pinned as (
      update mh.staff set account=$2 where email=$1 and active and account is null returning 1
    ) select 1 from pinned union all select 1 from mh.staff where active and email=$1 and account=$2`,[user.email,user.id]);
    if (!row) deny(403);
  }
  const ops=operations({
    query,digest,randomHex:n=>hex(random(n)),
    encode:async(ref,data)=>encrypt(await vault(),ref+':request',enc.encode(JSON.stringify(data))),
    decode:async(ref,data)=>parse(await decrypt(await vault(),ref+':request',data))
  });
  return async req => {
    const headers=new Headers({'Cache-Control':'no-store, max-age=0',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"});
    const send=(status,data={})=>Response.json(data,{status,headers});
    try {
      if (req.headers.get('origin')!==origin) deny(403);
      headers.set('Access-Control-Allow-Origin',origin);
      headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');
      const url=new URL(req.url);
      if (url.search) deny(400);
      const action=url.pathname.match(/^(?:\/functions\/v1)?\/mh-service\/(print|track|desk|catalogue|request)$/)?.[1];
      if (!action) deny(404);
      if (req.method==='OPTIONS') return new Response(null,{status:204,headers});
      if (req.method!=='POST') deny(405);
      const type=req.headers.get('content-type')?.split(';')[0];
      // Enforce a global budget even if address headers are missing or unreliable.
      const ip=(req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',').pop() || 'other').trim();
      const scope=action+':'+await digest(now().toISOString().slice(0,16)+':'+ip);
      await limit(action,{print:25,track:300,desk:150,catalogue:300,request:60}[action]);
      await limit(scope,{print:6,track:30,desk:60,catalogue:40,request:12}[action]);
      if (action==='track') {
        if (type!=='text/plain') deny(415);
        const code=dec.decode(await body(req,32));
        if (!/^[0-9a-f]{32}$/.test(code)) deny(404);
        const [job]=await query('select stage from mh.repair where digest=$1 and expires>now()',[await digest(code)]);
        if (!job) deny(404);
        return send(200,{status:states[job.stage]});
      }
      if (action==='print') {
        if (type!=='application/octet-stream') deny(415);
        const data=await body(req,10001025);
        const cut=data.indexOf(10);
        if (cut<1 || cut>1024) deny(400);
        const settings=parse(data.subarray(0,cut));
        const {size,colour,sides,finish,pages,copies,phone,submission}=settings || {};
        const job={size,colour,sides,finish,pages,copies};
        if (!validPrint(job) || typeof phone!=='string' || !/^\+?[\d ()-]{10,22}$/.test(phone) ||
            !/^\d{10,15}$/.test(phone.replace(/\D/g,'')) || typeof submission!=='string' ||
            !/^[a-f0-9-]{36}$/.test(submission)) deny(400);
        const pdf=data.subarray(cut+1);
        if (pdf.length>10000000) deny(413);
        const replay=await digest(submission);
        const [existing]=await query('select ref from mh.job where replay=$1 and expires>now()',[replay]);
        if (existing) return send(200,{reference:existing.ref});
        let count;
        try { count=await inspect(pdf); } catch {deny(415);}
        if (count!==pages) return send(422,{pages:count});
        const ref=hex(random(8));
        const key=await vault();
        const info=enc.encode(JSON.stringify({...job,phone,estimatePence:printEstimate(job)}));
        const [row]=await query('select mh.enqueue($1,$2,$3::bytea,$4::bytea) as ref',
          [ref,replay,await encrypt(key,ref+':settings',info),await encrypt(key,ref+':file',pdf)]);
        if (!row?.ref) deny(503);
        return send(201,{reference:row.ref});
      }
      if (type!=='application/json') deny(415);
      if(action==='catalogue') return send(200,await ops.catalogue());
      if(action==='request') return send(201,await ops.save(parse(await body(req,8192))||{}));
      await staff(req);
      const data=parse(await body(req,2048))||{};
      const {op,ref,stage,prior}=data;
      if(['catalogue','product','unlist','rate','unrate','process'].includes(op)) return send(200,await ops.manage(data));
      if (op==='list') {
        const repairs=await query('select ref,stage,revised,expires from mh.repair where expires>now() order by revised desc limit 500');
        const rows=await query('select ref,details,created,expires from mh.job where expires>now() order by created');
        const key=rows.length ? await vault() : null;
        const jobs=await Promise.all(rows.map(async ({ref,details,created,expires})=>({
          ref,created,expires,...parse(await decrypt(key,ref+':settings',details))
        })));
        return send(200,{repairs,jobs,requests:await ops.queue()});
      }
      if (op==='new') {
        const code=hex(random(16));
        const ticket=hex(random(6));
        await query("insert into mh.repair(ref,digest,stage) values ($1,$2,'received')",[ticket,await digest(code)]);
        return send(201,{ref:ticket,code});
      }
      if (typeof ref!=='string') deny(400);
      if (op==='file' || op==='remove') {
        if (!/^[a-f0-9]{16}$/.test(ref)) deny(400);
        if (op==='remove') {
          await query('delete from mh.job where ref=$1',[ref]);
          return send(200,{ok:true});
        }
        const [row]=await query('select pdf from mh.job where ref=$1 and expires>now()',[ref]);
        if (!row) deny(404);
        headers.set('Content-Type','application/octet-stream');
        headers.set('Content-Disposition','attachment; filename="mh-'+ref+'.pdf"');
        return new Response(await decrypt(await vault(),ref+':file',row.pdf),{headers});
      }
      if (!/^[a-f0-9]{12}$/.test(ref)) deny(400);
      if (op==='revoke') {
        await query('delete from mh.repair where ref=$1',[ref]);
        return send(200,{ok:true});
      }
      if (op==='set' && typeof stage==='string' && Object.hasOwn(states,stage) && typeof prior==='string') {
        const [row]=await query(`update mh.repair set stage=$2,revised=now(),
          expires=now()+case when $2='collected' then interval '1 day' else interval '90 days' end
          where ref=$1 and expires>now() and stage=$3 returning ref`,[ref,stage,prior]);
        if (!row) deny(409);
        return send(200,{ok:true});
      }
      deny(400);
    } catch(error) {
      // Do not log request bodies, database errors, session tokens, or codes.
      return send([400,401,403,404,405,409,413,415,429,503].includes(error.status) ? error.status : 503);
    }
  };
}
