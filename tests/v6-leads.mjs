import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const src = read('script.js');
new vm.Script(src);
assert.doesNotMatch(src, /n8n.cloud|REPAIR_LEAD_ENDPOINT/);
const rows = [], cache = new Map(), emails = [];
let recipient = '';
const sheet = {
  getLastRow: () => rows.length,
  appendRow: row => rows.push(row),
  getRange: (start, col, count) => ({
    getValues: () => rows.slice(start-1,start-1+count),
    createTextFinder: ref => ({matchEntireCell: () => ({findNext: () => rows.some(r => r[1]===ref)})})
  })
};
const ctx = vm.createContext({
  SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='STAFF_EMAIL'?recipient:'test'})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  Utilities:{DigestAlgorithm:{},computeDigest:(_,s)=>[...createHash('sha256').update(s).digest()],formatDate:d=>d.toISOString().slice(0,10)},
  ContentService:{MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  MailApp:{getRemainingDailyQuota:()=>50,sendEmail:(...args)=>emails.push(args)}
});
vm.runInContext(read('automation/google-apps-script.gs'),ctx);
rows.push(vm.runInContext('HEADERS',ctx));
const sample={reference:'MHC-20270102-ABC123',page:'/MH-Connect/phone-repairs.html',enquiryType:'Phone repair enquiry',
  details:{name:'Demo',phone:'07700900000',model:'Samsung S24 Ultra',issue:'=1+1',message:'Cracked screen',visit:'2027-01-04'}};
const post=p=>ctx.doPost({postData:{contents:JSON.stringify(p)}});
assert.equal(post(sample).ok,true);
assert.equal(post(sample).duplicate,true);
assert.equal(rows.length,2);
assert.match(rows[1][7],/^'=1\+1\nCracked screen\nVisit requested 2027-01-04/);
assert.equal(emails.length,0);
for(const bad of [{website:'bot'},{page:'/other'},{reference:'wrong'},{details:{}},{submittedAt:1001,formStartedAt:1000}]) assert.equal(post({...sample,...bad}).ok,false);
recipient='shop@example.invalid';
const print={...sample,reference:'MHC-20270102-ABC124',enquiryType:'Printing',details:{service:'A4',quantity:'12'}};
assert.equal(post(print).ok,true);
assert.equal(rows[2][8],'12');
assert.equal(post(print).duplicate,true);
assert.equal(emails.length,1);
assert.doesNotMatch(JSON.stringify(emails),/07700|Demo/);
rows[1][2]='Closed';
rows[2][13]=vm.runInContext('new Date("2099-01-01")',ctx);
ctx.sendDailyLeadDigest();
assert.equal(emails.length,1);
rows[2][13]='';
ctx.sendDailyLeadDigest();
assert.equal(emails.length,2);
assert.match(emails[1][0].body,/ABC124/);
assert.doesNotMatch(emails[1][0].body,/ABC123/);
assert.match(ctx.quoteText_(sample.reference,85),/£85.00/);
for(const amount of [-1,0,NaN,1.234,'89']) assert.throws(()=>ctx.quoteText_(sample.reference,amount));
vm.runInContext(src.slice(src.indexOf('async function captureEnquiryRecord'),src.indexOf('function getLeadSourcePage')),ctx);
ctx.LEAD_CAPTURE_ENDPOINT='mock';
for(const data of [{ok:false},{ok:true,reference:'wrong'},{ok:true,reference:sample.reference}]) {
  ctx.fetchWithTimeout=async()=>({ok:true,json:async()=>data});
  assert.equal((await ctx.captureEnquiryRecord(sample)).confirmed,data.reference===sample.reference);
}
ctx.fetchWithTimeout=async()=>{throw Error('offline')};
assert.equal((await ctx.captureEnquiryRecord(sample)).sent,false);
console.log('V6 passed: repair, print, duplicates, validation, consent defaults, alerts, digest, quotes, receipts and offline fallback.');
