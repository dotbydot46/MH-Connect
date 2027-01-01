// Run separately from GitHub Pages. No public read route for documents or admin actions.
import { createServer } from 'node:http';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { validPrint, printEstimate } from '../shop-logic.mjs';

const states = {
  received: 'Device received',
  parts: 'Waiting for parts',
  repairing: 'Being repaired',
  ready: 'Ready for collection',
  collected: 'Collected'
};
const digest = code => createHash('sha256').update(code).digest('hex');
const hour = 3600000;

export function openStore(path, key) {
  if (!/^[a-f0-9]{64}$/i.test(key)) throw Error('Supply a private 32-byte SHOP_KEY in hex.');
  const secret = Buffer.from(key, 'hex');
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA secure_delete=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS repairs(id TEXT PRIMARY KEY, status TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS jobs(ref TEXT PRIMARY KEY, info BLOB, pdf BLOB, expires INTEGER);`);
  function seal(value, context) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secret, iv);
    cipher.setAAD(Buffer.from(context));
    const data = Buffer.concat([cipher.update(value), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]);
  }
  function read(value, context) {
    const decipher = createDecipheriv('aes-256-gcm', secret, value.subarray(0,12));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(value.subarray(12,28));
    return Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]);
  }
  return {
    close: () => db.close(),
    purge(now = Date.now()) {
      db.prepare('DELETE FROM jobs WHERE expires <= ?').run(now);
      db.prepare('DELETE FROM repairs WHERE expires <= ?').run(now);
    },
    create() {
      const code = randomBytes(16).toString('hex');
      const id = digest(code);
      db.prepare('INSERT INTO repairs VALUES(?,?,?)').run(id, states.received, Date.now()+90*24*hour);
      return {id, code};
    },
    set(id, state) {
      if (!Object.hasOwn(states,state)) throw Error('Unknown repair status');
      const expires = Date.now() + (state === 'collected' ? 24 : 90*24)*hour;
      const result = db.prepare('UPDATE repairs SET status=?, expires=? WHERE id=? AND expires>?')
        .run(states[state], expires, id, Date.now());
      if (!result.changes) throw Error('No active repair');
    },
    revoke: id => db.prepare('DELETE FROM repairs WHERE id=?').run(id),
    track: code => db.prepare('SELECT status FROM repairs WHERE id=? AND expires>?').get(digest(code), Date.now())?.status,
    add(job, pdf) {
      if (db.prepare('SELECT count(*) AS n FROM jobs').get().n >= 100) throw Error('Queue full');
      const ref = randomBytes(8).toString('hex');
      db.prepare('INSERT INTO jobs VALUES(?,?,?,?)').run(ref,seal(JSON.stringify(job), ref + ':info'),
        seal(pdf,ref + ':pdf'),Date.now()+24*hour-60000);
      return ref;
    },
    list: () => db.prepare('SELECT ref,info,expires FROM jobs WHERE expires>? ORDER BY expires').all(Date.now())
      .map(({ref,info,expires}) => ({ref, ...JSON.parse(read(info,ref + ':info')), expires: new Date(expires).toISOString()})),
    file(ref) {
      const row = db.prepare('SELECT pdf FROM jobs WHERE ref=? AND expires>?').get(ref,Date.now());
      if (!row) throw Error('No active print request');
      return read(row.pdf,ref + ':pdf');
    },
    remove: ref => db.prepare('DELETE FROM jobs WHERE ref=?').run(ref)
  };
}

export function api(store, origin) {
  const attempts = new Map();
  let uploads = 0;
  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000 }, async (req,res) => {
    const send = (status, data = {}) => {
      res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(data));
    };
    if (req.headers.origin !== origin) return send(403);
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    if (req.method === 'OPTIONS') return send(204);
    const print = req.url === '/print';
    if (req.method !== 'POST' || (!print && req.url !== '/track')) return send(404);
    // Only the trusted loopback proxy may set X-Real-IP. Never expose this listener.
    const source = req.headers['x-real-ip'] || req.socket.remoteAddress;
    const bucket = source + req.url;
    const count = (attempts.get(bucket) || 0) + 1;
    if (attempts.size >= 10000 || count > (print ? 6 : 25) || (print && uploads >= 3)) return send(429);
    attempts.set(bucket,count);
    const limit = print ? 10001024 : 32;
    if (Number(req.headers['content-length']) > limit) return send(413);
    if (print) uploads++;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) return send(413);
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (!print) {
        const code = body.toString();
        const status = /^[a-f0-9]{32}$/.test(code) && store.track(code);
        return status ? send(200,{status}) : send(404);
      }
      // One JSON line of settings, then PDF bytes. Never store the filename or render the file.
      if (req.headers['content-type'] !== 'application/octet-stream') return send(415);
      const cut = body.indexOf(10);
      if (cut < 1 || cut > 1024) return send(400);
      const {size:paper,colour,sides,finish,pages,copies,phone} = JSON.parse(body.subarray(0,cut));
      const job = {size:paper,colour,sides,finish,pages,copies};
      if (!validPrint(job) || typeof phone !== 'string' || !/^\+?[\d ()-]{10,22}$/.test(phone)
          || !/^\d{10,15}$/.test(phone.replace(/\D/g,''))) return send(400);
      const pdf = body.subarray(cut+1);
      if (pdf.length > 10000000 || pdf.subarray(0,5).toString() !== '%PDF-'
          || !pdf.subarray(-1024).includes('%%EOF')) return send(415);
      const reference = store.add({...job, phone, estimatePence:printEstimate(job)}, pdf);
      return send(201,{reference});
    } catch { return send(400); }
    finally { if (print) uploads--; }
  });
  const timer = setInterval(() => { attempts.clear(); store.purge(); }, 60000);
  timer.unref();
  server.on('close', () => clearInterval(timer));
  return server;
}
