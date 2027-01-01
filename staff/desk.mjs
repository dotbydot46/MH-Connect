import { privateApi, publicAuthKey, products, models, issueOptions, preferenceOptions } from '../shop-data.mjs?v=ops1';
import { money } from '../shop-logic.mjs';

const $=s=>document.querySelector(s);
const getDate=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const stageNames={received:'Device received',parts:'Waiting for parts',repairing:'Being repaired',ready:'Ready for collection',collected:'Collected'};
const node=(tag,text,cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;};
let dismiss;
function note(text) {
  clearTimeout(dismiss);
  $('#notice').textContent=text;
  if(token && text) dismiss=setTimeout(()=>{$('#notice').textContent='';},9000);
}
const authBase=privateApi && new URL(privateApi).origin+'/auth/v1';
const masked=()=>document.hidden || !token;
let token='',idle,refreshTimer,sessionTimer,sequence=0,busy=false,version=0;
const slip=$('#slip');
const login=$('#login');
const auth=(path,body,jwt)=>fetch(authBase+path,{
  method:'POST',headers:{'Content-Type':'application/json',apikey:publicAuthKey,...(jwt?{Authorization:'Bearer '+jwt}:{})},
  credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),
  body:JSON.stringify(body)
});

function signOut(message='Signed out.') {
  const old=token;
  token='';
  document.title='Service desk · MH Connect';
  sequence++;version++;
  clearTimeout(idle);clearTimeout(sessionTimer);clearInterval(refreshTimer);
  if (slip.open) slip.close();
  $('#private-code').textContent=$('#ticket').textContent=$('#sync').textContent='';
  $('#jobs').replaceChildren(); $('#tickets').replaceChildren();
  for(const id of ['items','rates','requests'])$('#'+id).replaceChildren();
  productForm.reset();rateForm.reset();rates.brand.onchange();
  $('#search').value='';
  login.reset();
  $('#exit').hidden=$('#desk').hidden=true;
  $('#entry').hidden=false;
  busy=false;note(message);
  if (old) auth('/logout?scope=local',{},old).catch(()=>{});
}
function touch(){
  if (!token) return;
  clearTimeout(idle);
  idle=setTimeout(()=>signOut('Signed out after 15 minutes of inactivity.'),900000);
}
for(const evt of ['pointerdown','keydown']) document.addEventListener(evt,touch);
$('#exit').onclick=()=>signOut();
window.addEventListener('pagehide',()=>signOut(''));
document.addEventListener('visibilitychange',()=>{
  if (!token) return;
  $('#desk').hidden=document.hidden;
  if (!document.hidden) refresh();
});

async function desk(op,props={}) {
  const id=sequence;
  if (!token) throw Error('Signed out.');
  const reply=await fetch(privateApi+'/desk',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({op,...props}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
    redirect:'error',signal:AbortSignal.timeout(30000)
  });
  if (id!==sequence) throw Error('Session closed.');
  if ([401,403].includes(reply.status)) {
    signOut('Sign in with your authorised staff account.');
    throw Error('Access denied.');
  }
  if (reply.status===409) throw Error('The request, price or stock changed, or units are reserved. Refresh and check before saving.');
  if (!reply.ok) throw Error('Could not confirm this action. Refresh and check before trying again.');
  const result=op==='file'?await reply.blob():await reply.json();
  if (id!==sequence) throw Error('Session closed.');
  return result;
}

async function change(button,action) {
  if (busy||masked()) return;
  const id=sequence;
  busy=true;button.disabled=true;version++;note('');
  try {
    await action();
    if (token && id===sequence) await refresh(true);
  } catch(e) {
    if (token && id===sequence) note(e.message);
  } finally {
    if (id===sequence) busy=false;
    button.disabled=false;
  }
}
function button(title,action,cls='outline') {
  const el=node('button',title,cls);
  el.onclick=()=>change(el,action);
  return el;
}
function jobCard(j){
  const card=node('article',''),info=node('div',''),actions=node('div','','actions');
  const ref=j.ref.toUpperCase(), price=j.estimatePence==null?'Quote required':money(j.estimatePence)+' estimate';
  info.append(node('h3',ref+' · '+price),node('p',[j.size,j.colour,j.sides,j.finish].join(' · ')),
    node('p',j.pages+' pages × '+j.copies+' copies · Expires '+getDate(j.expires),'muted'));
  const tel=node('a',j.phone);tel.href='tel:'+j.phone.replace(/[^0-9+]/g,'');info.append(tel);
  actions.append(button('Download PDF',async()=>{
    if (!confirm('Use a shop device. Scan the PDF before opening it and delete the download after printing. Continue?'))return;
    const blob=await desk('file',{ref:j.ref});
    const link=node('a','');
    link.href=URL.createObjectURL(blob);
    link.download='MH-'+ref+'.pdf';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    note('Download requested. Scan before opening and delete all local copies after printing.');
  },''),button('Remove',async()=>{
    if(!confirm('Permanently remove '+ref+' and its contact number from the print queue?'))return;
    await desk('remove',{ref:j.ref});note('Print request removed. Clear any remaining downloads and print history.');
  }));
  card.append(info,actions);return card;
}
function repairCard(r) {
  const card=node('article',''),info=node('div',''),actions=node('div','','actions');
  card.dataset.ref=r.ref;
  info.append(node('h3',r.ref.toUpperCase()),node('p',stageNames[r.stage]),node('p','Updated '+getDate(r.revised)+' · Expires '+getDate(r.expires),'muted'));
  const select=node('select','');
  for (const [key,label] of Object.entries(stageNames))select.add(new Option(label,key));
  select.setAttribute('aria-label','Stage for '+r.ref.toUpperCase());
  select.value=r.stage;
  const save=button('Save',async()=>{
    const stage=select.value;
    if (stage==='collected' && !confirm('Has the customer collected the device? The code will expire in 24 hours.'))return;
    await desk('set',{ref:r.ref,stage,prior:r.stage});
    note(r.ref.toUpperCase()+' saved · '+stageNames[stage]);
  },'');
  save.disabled=true;
  select.onchange=()=>{save.disabled=select.value===r.stage;select.dataset.pending=String(!save.disabled);};
  actions.append(select,save,button('Revoke',async()=>{
    if(!confirm('Remove '+r.ref.toUpperCase()+' from tracking and permanently disable its code?'))return;
    await desk('revoke',{ref:r.ref});note('Code revoked.');
  }));
  card.append(info,actions);return card;
}
function filter(){
  const text=$('#search').value.toLowerCase().replace(/[\s-]/g,'');
  for(const row of document.querySelectorAll('#tickets article'))row.hidden=!row.dataset.ref.includes(text);
}
const productForm=$('#product-form'),rateForm=$('#rate-form');
function options(el,values) {
  el.replaceChildren(...values.map(v=>new Option(v,v)));
}
for(const x of products) productForm.elements.art.add(new Option(x.name,x.art));
const rates=rateForm.elements;
options(rates.brand,Object.keys(models).filter(k=>models[k].length));
rates.brand.onchange=()=>options(rates.model,models[rates.brand.value]);
rates.brand.onchange();
options(rates.issue,issueOptions);
options(rates.preference,preferenceOptions);
let editing;
productForm.onreset=()=>{
  editing=null;
  productForm.querySelector('[type=submit]').textContent='Add product';
};
function itemCard(item){
  const card=node('article',''),info=node('div',''),actions=node('div','','actions');
  info.append(node('h3',item.name+' · '+money(item.price)),node('p',item.detail),
    node('p',item.onHand+' on hand · '+item.stock+' available · '+(item.onHand-item.stock)+' reserved','muted'));
  actions.append(button('Edit',()=>{
    editing=item;
    const fields=productForm.elements;
    fields.art.value=item.art;
    fields.label.value=item.name;
    fields.detail.value=item.detail;
    fields.price.value=(item.price/100).toFixed(2);
    fields.stock.value=item.onHand;
    productForm.querySelector('[type=submit]').textContent='Update product';
    fields.label.focus();
  }),button('Unlist',async()=>{
    if(!confirm('Remove '+item.name+' from the catalogue?'))return;
    await desk('unlist',{id:item.id,revision:item.revision});
    if(editing?.id===item.id) productForm.reset();
    note('Listing removed.');
  }));
  card.append(info,actions);
  return card;
}
function rateCard(rate) {
  const card=node('article',''),info=node('div',''),actions=node('div','','actions');
  info.append(node('h3',rate.brand+' '+rate.model+' · '+money(rate.price)),node('p',rate.issue+' · '+rate.preference));
  actions.append(button('Edit',()=>{
    rates.brand.value=rate.brand;rates.brand.onchange();
    for(const key of ['model','issue','preference'])rates[key].value=rate[key];
    rates.price.value=(rate.price/100).toFixed(2);rates.price.focus();
  }),button('Remove',async()=>{
    if(!confirm('Remove this estimate and return to pricing on request?'))return;
    await desk('unrate',rate);note('Estimate removed.');
  }));
  card.append(info,actions);return card;
}
productForm.onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(productForm));
  const payload={art:data.art,name:data.label,detail:data.detail,price:Math.round(Number(data.price)*100),stock:Number(data.stock)};
  if(editing)Object.assign(payload,{id:editing.id,revision:editing.revision});
  change(e.submitter||productForm.querySelector('[type=submit]'),async()=>{
    await desk('product',payload);
    productForm.reset();note('Catalogue updated.');
  });
};
rateForm.onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(rateForm));
  data.price=Math.round(Number(data.price)*100);
  change(e.submitter||rateForm.querySelector('button'),async()=>{
    await desk('rate',data);rates.price.value='';note('Estimate saved.');
  });
};
function requestCard(r){
  const card=node('article',''),info=node('div',''),actions=node('div','','actions');
  const label={booking:'Repair enquiry',valuation:'Valuation',collection:'Collection'}[r.kind];
  info.append(node('h3',label+' · '+(r.reference||r.ref.toUpperCase())),node('p',
    r.state.toUpperCase()+' · Received '+getDate(r.created)+' · Expires '+getDate(r.expires),'muted'));
  if(r.kind==='collection') {
    for(const line of r.lines) info.append(node('p',line.qty+' × '+line.name+' · '+money(line.price)+(line.note?' · '+line.note:'')));
    if(r.reservable) info.append(node('strong','Total · '+money(r.lines.reduce((sum,x)=>sum+x.qty*x.price,0))));
    else info.append(node('p','Availability enquiry. Check the items and quote the customer manually.'));
  } else if(r.kind==='valuation'){
    info.append(node('p',[r.intent,r.model,r.storage,r.condition,r.notes].filter(Boolean).join(' · ')));
  } else {
    info.append(node('p',[r.name,r.model,r.issue,r.preference].join(' · ')),node('p',r.message));
    if(r.visit)info.append(node('p','Requested visit · '+r.visit));
    if(r.email)info.append(node('p',r.email));
  }
  const tel=node('a',r.phone);tel.href='tel:'+r.phone.replace(/[^0-9+]/g,'');
  info.append(node('br',''),tel);
  const process=(title,action,prompt)=>button(title,async()=>{
    if(!confirm(prompt))return;
    const result=await desk('process',{ref:r.ref,prior:r.state,action});
    if(action==='checkin')return showSlip(result);
    note({book:'Booking recorded.',reserve:'Stock held for 48 hours.',collect:'Collected. Stock updated.',close:'Request removed.'}[action]);
  },action==='close'?'outline':'');
  if(r.kind==='booking'){
    if(r.state==='new') actions.append(process('Book','book','Have you agreed the visit with the customer?'));
    actions.append(process('Check in','checkin','Device received? This closes the enquiry and issues a tracking slip.'));
  }
  if(r.kind==='collection'&&r.reservable) actions.append(r.state==='new'?
    process('Reserve','reserve','Have you confirmed the order and set the items aside for 48 hours?'):
    process('Collected','collect','Has the customer paid and collected all items? Stock will be reduced.'));
  actions.append(process(r.state==='reserved'?'Release hold':'Close request','close',
    'Remove this request and its contact details? Any held items will return to available stock.'));
  card.append(info,actions);return card;
}
function tab(id){
  for(const [button,panel] of Object.entries({prints:'documents',repairs:'devices',leads:'inbox',prices:'pricing'})){
    $('#'+button).setAttribute('aria-pressed',String(id===button));
    $('#'+panel).hidden=id!==button;
  }
  if(id==='prices')refresh();
}
for(const id of ['prints','repairs','leads','prices'])$('#'+id).onclick=()=>tab(id);
$('#search').oninput=filter;
async function refresh(force=false) {
  if(!token || (!force && (busy||document.hidden||$('[data-pending=true]')||slip.open)))return;
  const current=++version;
  try {
    const {repairs,jobs,requests}=await desk('list');
    const inventory=$('#pricing').hidden?null:await desk('catalogue');
    if(current!==version||(!force&&$('[data-pending=true]')))return;
    if(inventory) {
      $('#items').replaceChildren(...(inventory.items.length?inventory.items.map(itemCard):[node('div','Add a product to show its confirmed price and stock.','blank')]));
      $('#rates').replaceChildren(...(inventory.rates.length?inventory.rates.map(rateCard):[node('div','Repairs without an estimate show price on request.','blank')]));
    }
    $('#requests').replaceChildren(...(requests.length?requests.map(requestCard):[node('div','No open customer requests.','blank')]));
    $('#leads b').textContent=requests.length;
    const waiting=requests.filter(r=>r.state==='new').length+jobs.length;
    document.title=(waiting?'('+waiting+') ':'')+'Service desk · MH Connect';
    $('#jobs').replaceChildren(...(jobs.length?jobs.map(jobCard):[node('div','No print jobs waiting.','blank')]));
    $('#tickets').replaceChildren(...(repairs.length?repairs.map(repairCard):[node('div','No active repairs. Check in a device to issue a private code.','blank')]));
    $('#prints b').textContent=jobs.length;$('#repairs b').textContent=repairs.length;
    $('#sync').textContent='Checked '+getDate(new Date())+' · Refreshes every minute';
    filter();
  } catch {
    if(token && current===version)$('#sync').textContent='Updates unavailable. Refresh before using these details.';
  }
}
$('#refresh').onclick=()=>{if(!busy)refresh(true);};
$('#new').onclick=()=>change($('#new'),async()=>{
  if(!confirm('Device received? Issue a private tracking code for this repair?'))return;
  showSlip(await desk('new'));
});
function showSlip({code,ref}) {
  tab('repairs');$('#search').value='';
  $('#ticket').textContent=ref.toUpperCase();
  $('#private-code').textContent=code.toUpperCase().match(/.{4}/g).join(' ');
  $('#copy').textContent='Copy code';
  slip.showModal();
}
slip.oncancel=e=>e.preventDefault();
slip.onclose=()=>{$('#private-code').textContent=$('#ticket').textContent='';};
$('#copy').onclick=async()=>{
  try {await navigator.clipboard.writeText($('#private-code').textContent);$('#copy').textContent='Copied';}
  catch {$('#copy').textContent='Select code above';}
};
$('#print').onclick=()=>window.print();
$('#done').onclick=()=>slip.close();
login.onsubmit=async event=>{
  event.preventDefault();
  if(!privateApi || !publicAuthKey || window.top!==window.self)return;
  const btn=$('#login button');
  btn.disabled=true;note('Checking your sign-in…');
  try {
    const attempt=sequence;
    const res=await auth('/token?grant_type=password',{email:$('#email').value.trim(),password:$('#password').value});
    const result=await res.json();
    if(attempt!==sequence)return;
    if(!res.ok||!result.access_token) throw Error();
    token=result.access_token;sequence++;
    await desk('list');
    login.reset();$('#entry').hidden=true;
    $('#exit').hidden=false;$('#desk').hidden=document.hidden;
    note('');tab('leads');touch();
    sessionTimer=setTimeout(()=>signOut('Sign in again to continue.'),Math.max(1,result.expires_in-20)*1000);
    refreshTimer=setInterval(refresh,60000);await refresh();
  } catch {signOut('Sign-in failed. Check your staff account or try again later.');}
  finally {$('#password').value='';btn.disabled=false;}
};
if(privateApi && publicAuthKey && window.top===window.self) $('#login button').disabled=false;
else note('Staff access is not available on this page yet.');
