import { products, models, issueOptions, preferenceOptions } from '../../shop-data.mjs';

const reject = (status=400) => { throw Object.assign(Error('Invalid request'),{status}); };
const string = (s,max,min=0) => {
  if (typeof s!=='string'||s.length>max||s.trim().length<min||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s)) reject();
  return s.trim();
};
const int=(v,min,max)=>{
  if (!Number.isSafeInteger(v)||v<min||v>max) reject();
  return v;
};
const uuid=value=>{
  if (typeof value!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(value)) reject();
  return value;
};
const oneOf=(list,item)=>list.includes(item)?item:reject();
const arts=products.map(x=>x.art);

export function operations({query,encode,decode,randomHex,digest}) {
  async function catalogue(staff=false){
    const items=await query('select id,name,detail,art,price,stock,available,revision from mh.available order by name,id');
    const rates=await query('select brand,model,issue,preference,price from mh.rate order by brand, model, issue, preference');
    return {items:items.map(({available,stock,revision,...rest})=>({
      ...rest,category:products.find(x=>x.art===rest.art)?.category,
      stock:available,...(staff?{onHand:stock,revision}:{})
    })),rates};
  }

  async function save(input) {
    const {kind,phone,submission}=input;
    oneOf(['booking','collection','valuation'],kind);
    const replay=await digest(uuid(submission));
    if (!/^\+?[0-9 ()-]{10,22}$/.test(string(phone,22))||!/^\d{10,15}$/.test(phone.replace(/\D/g,''))) reject();
    const [existing]=await query('select ref from mh.request where replay=$1 and expires>now()',[replay]);
    if (existing) return {reference:existing.ref};
    const details={phone};
    const basket=[];
    if (kind==='collection') {
      if (!Array.isArray(input.lines)||!input.lines.length||input.lines.length>8) reject();
      const requested=new Map();
      const {items}=await catalogue();
      details.lines=[];
      for (const line of input.lines) {
        if(!line || typeof line!=='object') reject();
        const qty=int(line.qty,1,20);
        const note=string(line.note,140);
        const item=line.id ? items.find(i=>i.id===uuid(line.id)) : products.find(i=>i.art===line.art);
        if(!item||item.name!==line.name||item.price!==line.price) reject(409);
        const key=item.id||item.art;
        const total=(requested.get(key)||0)+qty;
        if(total>Math.min(item.stock??20,20)) reject(409);
        requested.set(key,total);
        if(item.id) {
          const aggregated=basket.find(x=>x.id===key);
          if(aggregated) aggregated.qty=total;
          else basket.push({id:key,name:item.name,qty,price:item.price,detail:item.detail});
        }
        details.lines.push({qty,note,name:item.name,price:item.price});
      }
      details.reservable=details.lines.every(x=>x.price!==null);
      if (!details.reservable) basket.length=0;
    } else if (kind==='valuation') {
      details.intent=oneOf(['Sell my phone','Trade in my phone'],input.intent);
      details.model=string(input.model,80,1);
      details.storage=oneOf(['Not sure','32 GB','64 GB','128 GB','256 GB','512 GB','1 TB'],input.storage);
      details.condition=oneOf(['Like new','Light wear','Heavy wear','Cracked or damaged','Does not turn on'],input.condition);
      details.notes=string(input.notes,240);
    } else {
      if(!/^MHC-\d{8}-[A-Z0-9]{6}$/.test(string(input.reference,19))) reject();
      details.reference=input.reference;
      details.name=string(input.name,90,1);
      details.model=string(input.model,100,1);
      details.issue=oneOf(issueOptions,input.issue);
      details.preference=oneOf(preferenceOptions,input.preference);
      details.visit=string(input.visit,10);
      if(details.visit&&!/^\d{4}-\d{2}-\d{2}$/.test(details.visit)) reject();
      details.message=string(input.message,2000,1);
      details.email=string(input.email,254);
    }
    const ref=randomHex(8);
    const encrypted=await encode(ref,details);
    const [row]=await query('select mh.accept_request($1,$2,$3,$4,$5) as ref',
      [ref,replay,encrypted,kind,JSON.stringify(basket)]);
    if(!row?.ref) reject(503);
    return {reference:row.ref};
  }
  async function queue() {
    const rows=await query('select ref,kind,state,details,created,expires from mh.request where expires>now() order by created limit 300');
    return Promise.all(rows.map(async({details,...r})=>({...r,...await decode(r.ref,details)})));
  }
  async function manage(input) {
    const {op,id,ref}=input;
    if (op==='catalogue') return catalogue(true);
    if (op==='product'||op==='unlist') {
      let fields=[null,null,null,null,null];
      if (op==='product') fields=[string(input.name,64,1),string(input.detail,90,1),oneOf(arts,input.art),
        int(input.price,1,1000000),int(input.stock,0,9999)];
      if (id || op==='unlist') {
        const [row]=await query('select mh.edit_product($1,$2,$3,$4,$5,$6,$7) as ok',
          [uuid(id),int(input.revision,1,2147483647),...fields]);
        if(!row.ok) reject(409);
      } else {
        await query('insert into mh.product(name,detail,art,price,stock) values($1,$2,$3,$4,$5)',fields);
      }
      return {ok:true};
    }
    if (op==='rate'||op==='unrate') {
      const brand=oneOf(Object.keys(models),input.brand);
      const key=[brand,oneOf(models[brand],input.model),oneOf(issueOptions,input.issue),
        oneOf(preferenceOptions,input.preference)];
      if (op==='unrate') await query('delete from mh.rate where brand=$1 and model=$2 and issue=$3 and preference=$4',key);
      else await query(`insert into mh.rate(brand,model,issue,preference,price) values ($1,$2,$3,$4,$5)
        on conflict (brand,model,issue,preference) do update set price=excluded.price`,[...key,int(input.price,1,1000000)]);
      return {ok:true};
    }
    if(op==='process') {
      if (typeof ref!=='string'||!/^[a-f0-9]{16}$/.test(ref)) reject();
      const action=oneOf(['reserve','collect','close','book','checkin'],input.action);
      const prior=oneOf(['new','booked','reserved'],input.prior);
      const ticket=randomHex(6),code=randomHex(16);
      const [row]=await query('select mh.process($1,$2,$3,$4,$5) as ok',[ref,action,prior,ticket,await digest(code)]);
      if(!row.ok) reject(409);
      return action==='checkin'?{ref:ticket,code}:{ok:true};
    }
    reject();
  }
  return {catalogue,save,queue,manage};
}
