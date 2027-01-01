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

import { matchesProduct } from '../shop-logic.mjs';
import { products, models } from '../shop-data.mjs';

test('search ignores USB-C punctuation and matches synonyms across fields', () => {
  const find = query => products.filter(item => matchesProduct(item,query)).map(item => item.art);
  for (const query of ['USB C charger','usb-c','USBC','type c cable']) assert.ok(find(query).includes('plug'));
  assert.ok(find('Samsung case').includes('case'));
  assert.ok(find('earphones').includes('buds'));
  assert.equal(find('unlisted-item').length,0);
  assert.equal(find('').length,products.length);
});

test('model selectors have unique options and distinguish Plus and Ultra', () => {
  for (const list of Object.values(models)) assert.equal(new Set(list).size,list.length);
  for (const name of ['Galaxy S24','Galaxy S24+','Galaxy S24 Ultra']) assert.ok(models.Samsung.includes(name));
  assert.ok(models.Apple.includes('iPhone 12 Pro Max'));
});

import { screenModels } from '../shop-logic.mjs';
test('screen enquiries use the requested range and keep OLED options separate', () => {
  const lcd = screenModels(models.Apple, 'lcd');
  const oled = screenModels(models.Apple, 'oled');
  for (const model of ['iPhone 7','iPhone XR','iPhone 11']) {
    assert.ok(lcd.includes(model));
    assert.ok(!oled.includes(model));
  }
  for (const model of ['iPhone 11 Pro','iPhone 17 Pro Max']) assert.ok(oled.includes(model));
  assert.ok(products.some(p => p.fit === 'lcd' && matchesProduct(p,'iphone 13 pro max incell',models.Apple)));
  assert.ok(!products.some(p => p.fit === 'oled' && matchesProduct(p,'iphone 7 oled',models.Apple)));
  assert.deepEqual(screenModels(models.Apple, undefined), []);
});

import { galaxyModels } from '../shop-logic.mjs';
import { modelCode, repairReference, samsungRequest, screenIssue } from '../enquiry.mjs';

test('Galaxy catalogue keeps families distinct and makes no price or stock claim', () => {
  const parts = products.filter(p => p.series);
  const finds = query => parts.filter(p => matchesProduct(p, query, models.Apple, models.Samsung)).map(p => p.series);
  assert.deepEqual(finds('Samsung parts'), ['A','S']);
  for (const product of parts) {
    assert.equal(product.price, null);
    assert.equal(product.stock, null);
    for (const model of galaxyModels(models.Samsung, product.series)) {
      assert.deepEqual(finds(model + ' screen'), [product.series], model);
    }
  }
  for (const query of ['A15 4G','SM-A155F/DSN','A54 battery','galaxyA34']) assert.deepEqual(finds(query), ['A']);
  for (const query of ['SM-S928B/DS','SM-G991B','S24 Ultra 5G','S20 FE']) assert.deepEqual(finds(query), ['S']);
  assert.deepEqual(finds('iPhone OLED'), []);
});

test('model codes preserve suffixes, allow an unknown device and reject numeric identifiers', () => {
  assert.equal(modelCode(' sm a155f/dsn '), 'SM-A155F/DSN');
  assert.equal(modelCode('SMS928B/DS'), 'SM-S928B/DS');
  assert.equal(modelCode('SM-G991B'), 'SM-G991B');
  assert.equal(modelCode(''), '');
  for (const invalid of ['SM-', '000000000000000', 'SM-A155F\nNote', 'name@example.test']) {
    assert.equal(modelCode(invalid), null);
  }
});

test('the same Samsung request yields structured choices and plain text without contact details', () => {
  const input = {issue: screenIssue, request_type: 'Part only', model_code: 'sm-a155f', network_variant: '4G',
    screen_type: 'LCD', frame_option:'Without frame', name:'Example', phone:'fixture', message:'Private notes'};
  const {fields,lines} = samsungRequest(input);
  assert.deepEqual(fields, {part_type:'Screen', request_type:'Part only', model_code:'SM-A155F',
    network_variant:'4G', screen_type:'LCD', frame_option:'Without frame'});
  const draft = lines.join('\n');
  assert.match(draft,/part type, availability and price without fitting/);
  for (const value of Object.values(fields)) assert.ok(draft.includes(value));
  assert.doesNotMatch(draft,/Example|fixture|Private notes|£/);
  const fitted = samsungRequest({...input, request_type:'Fitted repair', model_code:'', issue:'Charging port repair enquiry'});
  assert.equal(fitted.fields.part_type, 'Charging port');
  assert.ok(!('frame_option' in fitted.fields) && !('screen_type' in fitted.fields));
  assert.match(fitted.lines.join('\n'), /Model code: Please check[\s\S]+including fitting/);
  assert.deepEqual(samsungRequest({brand:'Apple'}), {fields:{}, lines:[]});
});

test('a generic repair rate cannot price a Samsung variant or a part-only request', () => {
  const row = {brand:'Samsung',model:'Galaxy A15',issue:screenIssue,preference:'test',price:1};
  for (const request_type of ['Fitted repair','Part only']) {
    assert.equal(repairEstimate([row],{...row,request_type}),null);
  }
});

test('one form draft and its retries share the public reference', () => {
  const form = {dataset:{}};
  const ref = repairReference(form);
  assert.match(ref, /^MHC-\d{8}-[A-Z0-9]{6}$/);
  assert.equal(repairReference(form),ref);
});
