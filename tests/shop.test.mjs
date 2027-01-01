import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { api, openStore } from '../private-service/api.mjs';
import { money, availability, repairEstimate, printEstimate } from '../shop-logic.mjs';

const job = {size:'A4',colour:'Black & white',sides:'Single-sided',finish:'No finishing',pages:1,copies:1};
test('A4 rates, discount, duplex and finishing per physical sheet', () => {
  assert.equal(printEstimate(job),50);
  assert.equal(printEstimate({...job, pages:9}),450);
  assert.equal(printEstimate({...job, pages:5,copies:2}),400);
  assert.equal(printEstimate({...job, pages:10,colour:'Colour'}),800);
  assert.equal(printEstimate({...job, pages:3,copies:2,sides:'Double-sided'}),260);
  assert.equal(printEstimate({...job, pages:3,copies:2,sides:'Double-sided',colour:'Colour',finish:'Laminate each sheet'}),1300);
  for (const extra of [{size:'A5'},{copies:0},{pages:2.5},{finish:'Staple each copy'}]) {
    assert.equal(printEstimate({...job,...extra}),null);
  }
});
test('only a unique exact match can quote a repair', () => {
  const row = {brand:'Example',model:'Test',issue:'Screen replacement enquiry',preference:'Lowest suitable cost',price:1234};
  assert.equal(repairEstimate([row],row),1234);
  assert.equal(repairEstimate([row,row],row),null);
  assert.equal(repairEstimate([row],{...row,preference:'Premium'}),null);
  assert.equal(repairEstimate([],row),null);
  assert.equal(money(null),'Ask for price');
  assert.equal(money(1234),'£12.34');
  assert.deepEqual([null,0,3].map(availability),['Check stock','Out of stock','3 in stock']);
});
async function setup(t) {
  const store = openStore(':memory:',randomBytes(32).toString('hex'));
  const origin = 'https://example.test';
  const server = api(store,origin);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => {server.close();store.close();});
  const post = (path,body,source=origin) => fetch('http://127.0.0.1:'+server.address().port+path,
    {method:'POST',body,headers:{Origin:source,'Content-Type':'application/octet-stream'}});
  return {store,post};
}
test('a private code returns only that status, with expiry and revocation',async t => {
  const {store,post} = await setup(t);
  const {id,code} = store.create();
  assert.equal((await post('/track',code,'https://other.example')).status,403);
  assert.equal((await post('/track','MHC-enquiry')).status,404);
  for (const [name,text] of [['parts','Waiting for parts'],['repairing','Being repaired'],['ready','Ready for collection']]) {
    store.set(id,name);
    const response = await post('/track',code);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.deepEqual(await response.json(),{status:text});
  }
  store.revoke(id);
  assert.equal((await post('/track',code)).status,404);
  const other = store.create();
  store.purge(Date.now()+91*86400000);
  assert.equal(store.track(other.code),undefined);
});
test('print files stay private and expire, invalid uploads fail',async t => {
  const {store,post} = await setup(t);
  const header = JSON.stringify({...job,phone:'07700900000'})+'\n';
  const pdf = '%PDF-1.7\nSynthetic test\n%%EOF';
  assert.equal((await post('/print',header+'text')).status,415);
  assert.equal((await post('/print','{}\n'+pdf)).status,400);
  const response = await post('/print',header+pdf);
  assert.equal(response.status,201);
  const {reference} = await response.json();
  assert.equal(store.file(reference).toString(),pdf);
  assert.equal(store.list()[0].estimatePence,50);
  assert.equal((await post('/print/'+reference,'')).status,404);
  store.purge(Date.now()+86400000);
  assert.deepEqual(store.list(),[]);
  assert.throws(() => store.file(reference));
});
