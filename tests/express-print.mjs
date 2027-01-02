import assert from 'node:assert/strict';
import {summary,makeDraft,setupExpress} from '../express-print.mjs';
const base = {size:'A4',colour:'Black & white',sides:'Single-sided',finish:'No finishing',pages:1,copies:1};
const price = changes => summary({...base,...changes})?.total;
assert.equal(price({}),50);
assert.equal(price({pages:9}),450);
assert.equal(price({pages:5,copies:2}),400);
assert.equal(price({pages:10,colour:'Colour'}),800);
assert.equal(price({pages:3,copies:2,sides:'Double-sided'}),260);
const odd = {...base,pages:3,copies:2,sides:'Double-sided',colour:'Colour',finish:'Laminate each sheet'};
const q = summary(odd);
assert.deepEqual([q.pages,q.sheets,q.print,q.finishing,q.total],[6,4,500,800,1300]);
for (const n of [0,-1,501,1.5,NaN,Infinity]) {
  assert.equal(summary({...base,pages:n}),null);
  assert.equal(makeDraft({...base,copies:n},'Today','ref'),'');
}
for (const option of [{size:'A5'},{size:'Other'},{finish:'Staple each copy'}]) {
  assert.equal(price(option),null);
  assert.doesNotMatch(makeDraft({...base,...option},'Today','ref'),/£/);
}
const el = {}, listeners = {};
const form = {
  querySelector:key => el[key] ??= {removeAttribute(name){delete this[name]},focus(){},select(){}},
  elements:{collection:{value:'Today if possible'}},
  addEventListener:(event,fn)=>listeners[event]=fn,
  reportValidity:()=>true
};
let job = odd, destination;
globalThis.window = {addEventListener(){},location:{assign:url=>destination=url}};
globalThis.document = {dispatchEvent(){}};
setupExpress(form,()=>job);
const email = el['[data-email-print]'];
const draft = el['[data-draft]'];
const original = draft.value;
assert.match(original,/£13.00/);
assert.match(original,/Today if possible/);
assert.equal(new URL(email.href).searchParams.get('body'),original);
form.onsubmit({preventDefault(){}});
assert.equal(new URL(destination).pathname,'/447337323727');
assert.equal(new URL(destination).searchParams.get('text'),original);
job = {...base,pages:10};
listeners.input();
assert.match(draft.value,/£4.00/);
assert.notEqual(original.split('\n')[1],draft.value.split('\n')[1]);
assert.match(el['[data-rate-note]'].textContent,/£1.00/);
job.pages = 0;
listeners.input();
assert.equal(draft.value,'');
assert.equal(email.href,undefined);
assert.equal(el['[data-print-actions]'].hidden,true);
console.log('Express Print passed: rates, sheet counts, finishing, quote-only, validation, draft links and edits.');
