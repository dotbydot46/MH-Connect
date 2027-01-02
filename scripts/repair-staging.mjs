// Serve a loopback-only copy of the repair form with a fixed fictional request.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

import { submitOnce } from './staging-submit.mjs';
const endpoint = process.env.MH_TEST_WEBHOOK;
if (!endpoint || !/^https:\/\/[a-z0-9-]+\.app\.n8n\.cloud\/webhook-test\/[a-z0-9-]+$/.test(endpoint)) {
  throw Error('Set MH_TEST_WEBHOOK to the n8n test webhook URL');
}
const source = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const form = source('phone-repairs.html').match(/<form[^>]+data-repair-form[\s\S]*?<\/form>/)?.[0];
if (!form) throw Error('Repair form missing');
const fixture = {
  brand: 'Apple', model: 'iPhone 13', issue: 'Screen replacement enquiry',
  name: 'Demo Customer', phone: '07700900042', email: 'pilot@example.invalid',
  message: 'Fictional cracked screen for InCell quote'
};
const page = `<!doctype html><html lang="en"><meta charset="utf-8">
<title>MH Connect · V4 test</title><link rel="stylesheet" href="/site.css">
<main style="max-width:640px;margin:2rem auto;padding:1rem">
<h1>Repair quote test</h1><p>Staging only · Fictional iPhone 13 · DEMO42</p>
${form}<script type="module" src="/script.js"></script>
<script type="module" src="/shop.mjs"></script>
<script type="module" src="/fixture.mjs"></script></main></html>`;
const setup = `
const form = document.querySelector('[data-repair-form]');

for (const [key, value] of Object.entries(${JSON.stringify(fixture)})) {
  const field = form.elements.namedItem(key);
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
  field.dispatchEvent(new Event('input', { bubbles: true }));
}
form.dataset.repairRef = 'MHC-20270102-DEMO42';
form.elements.issue.dispatchEvent(new Event('change', { bubbles: true }));
form.addEventListener('submit', event => {
  const fields = new FormData(form);
  for (const [key, value] of Object.entries(${JSON.stringify(fixture)})) {
    if (fields.get(key) !== value) {
      event.preventDefault();
      event.stopImmediatePropagation();
      alert('Reload to restore the fictional request.');
      return;
    }
  }
}, true);`;
const files = new Map([['/',page],['/fixture.mjs',setup]]);
for (const file of ['site.css','enquiry.mjs','shop.mjs','shop-logic.mjs','shop-data.mjs','script.js']) {
  let body = source(file);
  if (file === 'script.js') {
    body = body.replace(/const REPAIR_LEAD_ENDPOINT = "[^"]+";/, 'const REPAIR_LEAD_ENDPOINT = "/test-enquiry";');
    if (!body.includes('"/test-enquiry"')) throw Error('Test endpoint missing');
  }
  files.set('/'+file,body);
}
createServer(async (req,res)=>{
  const path = req.url.split('?')[0];
  if (req.headers.host !== '127.0.0.1:4184') return res.writeHead(403).end();
  if (path === '/test-enquiry' && req.method === 'POST') {
    if (req.headers.origin !== 'http://127.0.0.1:4184') return res.writeHead(403).end();
    let raw = '';
    for await (const data of req) {
      raw += data;
      if (raw.length > 8192) return res.writeHead(413).end();
    }
    const payload = Object.fromEntries(new URLSearchParams(raw));
    const valid = payload.reference === 'MHC-20270102-DEMO42' &&
      payload.enquiry_reference === payload.reference && payload.source === 'website' &&
      payload.device_model === 'Apple iPhone 13' && payload.repair_issue === fixture.issue &&
      payload.request_type === 'Fitted repair' && payload.email === fixture.email;
    if (!valid) return res.writeHead(400).end();
    // Forward a fixed allowlist of fictional fields. Discard free text.
    const body = new URLSearchParams({
      source: 'website', reference: payload.reference, enquiry_reference: payload.reference,
      device_model: payload.device_model, repair_issue: payload.repair_issue,
      request_type: payload.request_type, email: fixture.email, customer_name: fixture.name,
      phone_number: fixture.phone, message: fixture.message
    });
    try {
      const receipt = await submitOnce(endpoint, body);
      return res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify(receipt));
    } catch {
      return res.writeHead(502).end();
    }
  }
  if (!files.has(path)) {
    res.writeHead(404).end();
    return;
  }
  const type = path === '/' ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript';
  res.writeHead(200,{
    'Content-Type':type+'; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'none'; connect-src 'self'"
  });
  res.end(files.get(path));
}).listen(4184,'127.0.0.1',()=>console.log('http://127.0.0.1:4184/'));
