import { products as templates, models, repairPrices as defaults, privateApi, publicAuthKey } from './shop-data.mjs?v=ops1';
import { money, availability, repairEstimate, printChoices, printEstimate, validPrint } from './shop-logic.mjs';

const $ = selector => document.querySelector(selector);
const values = form => Object.fromEntries(new FormData(form));
const whatsapp = lines => {
  const message = ['Hi MH Connect,', ...lines].join('\n');
  window.location.assign('https://wa.me/447337323727?text=' + encodeURIComponent(message));
};

const connected=Boolean(privateApi && publicAuthKey);
let products=templates, repairPrices=defaults;
const request=(kind,data,submission)=>privateRequest('/request',JSON.stringify({kind,...data,submission}),{'Content-Type':'application/json'});
const validNumber=s=>/^\+?[0-9 ()-]{10,22}$/.test(s)&&/^\d{10,15}$/.test(s.replace(/\D/g,''));
const report=(el,message)=>{
  el.textContent=message;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'nearest'});
};
const saveError=e=>e.status===409?'Price or stock changed. Refresh and review the items before requesting collection.':
  e.status===400?'Please check the details, including your contact number.':
  'We couldn’t confirm this request. Call us on 07337 323727 before trying again.';
let reloadProducts=()=>{},reloadRepair=()=>{},refreshSequence=0;
async function syncPrices(){
  if(!connected)return;
  const current=++refreshSequence;
  try{
    const {items,rates}=await privateRequest('/catalogue','{}',{'Content-Type':'application/json'});
    if(current!==refreshSequence)return;
    if(!Array.isArray(items)||!Array.isArray(rates))throw Error();
    products=templates.flatMap(t=>{
      const matches=items.filter(x=>x.art===t.art);
      return matches.length?matches:[t];
    });
    repairPrices=rates;
  }catch{
    if(current!==refreshSequence)return;
    products=templates;repairPrices=defaults;
  }
  reloadProducts();reloadRepair();
}

function setupRepair(form) {
  const { brand, model, otherModel, visit } = form.elements;
  for (const name of Object.keys(models)) brand.add(new Option(name, name));
  function refreshModels() {
    model.length = 1;
    for (const name of models[brand.value] || []) model.add(new Option(name, name));
    if (brand.value) model.add(new Option('Other model', 'other'));
    if (brand.value === 'Other') model.value = 'other';
    otherModel.value = '';
  }
  function refresh() {
    const custom = model.value === 'other';
    otherModel.closest('label').hidden = otherModel.disabled = !custom;
    otherModel.required = custom;
    const request = values(form);
    const price = repairEstimate(repairPrices, request);
    $('[data-repair-total]').textContent = !request.model || !request.issue
      ? 'Choose a model and fault for an estimate.'
      : price ? 'Estimated repair cost · ' + money(price) : 'Price on request · We’ll check parts and send a quote.';
    visit.min = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/London'}).format(new Date());
    const sunday = visit.valueAsDate?.getUTCDay() === 0;
    visit.setCustomValidity(sunday ? 'The shop is closed on Sundays. Choose Monday to Saturday.' : '');
  }
  brand.addEventListener('change', refreshModels);
  form.addEventListener('change', refresh);
  form.addEventListener('input', refresh);
  form.addEventListener('reset', () => queueMicrotask(() => { refreshModels(); refresh(); }));
  reloadRepair=refresh;
  if(connected) form.recordBooking=(details,reference,visit)=>request('booking',{...details,reference,visit},crypto.randomUUID());
  refreshModels();
  refresh();
}

const advice = {
  phone: 'Tell us your preferred model, storage and budget. We’ll check what’s available in Croydon.',
  case: 'Include your exact phone model and preferred colour so we can check the fit.',
  plug: 'Tell us your device and whether you need a cable, a wall plug or both.',
  audio: 'Tell us what matters most to you, such as battery life or comfort.',
  speaker: 'Choose a size and budget, and tell us where you’ll use it.',
  watch: 'Include your phone model so we can check compatibility.',
  perfume: 'Tell us the fragrance, bottle size or scent you’re looking for.',
  buds: 'Include your phone model and preferred style of earbuds.'
};

function setupBag() {
  const lines = [];
  const bag = $('.bag-dialog');
  const count = $('[data-count]');
  const checkout = $('[data-checkout]');
  const order=$('#reserve'), message=$('[data-order-message]');
  const phone=order.elements.phone;
  let submission,pending=false;
  function changed() {
    submission=null;
    message.textContent='';
  }
  phone.oninput=changed;
  bag.onclose=()=>{phone.value='';message.textContent='';};
  bag.addEventListener('cancel',e=>{if(pending)e.preventDefault();});
  window.addEventListener('pagehide',()=>{phone.value='';});
  order.onsubmit=async e=>{
    e.preventDefault();
    if(!connected||pending||!lines.length)return;
    if(!validNumber(phone.value.trim()))return report(message,'Please enter a valid contact number.');
    const controls=[...bag.querySelectorAll('button,input')];
    controls.forEach(c=>c.disabled=true);
    pending=true;
    submission??=crypto.randomUUID();
    try{
      const items=lines.map(({item,qty,note})=>({id:item.id,art:item.art,name:item.name,price:item.price,qty,note}));
      const result=await request('collection',{lines:items,phone:phone.value.trim()},submission);
      if(!/^[a-f0-9]{16}$/.test(result.reference))throw Error();
      lines.length=0;
      order.reset();changed();drawBag();
      report(message,'Request received · '+result.reference.toUpperCase()+'. Keep this reference. We’ll call to confirm stock and collection.');
    }catch(err){report(message,saveError(err));}
    finally{controls.forEach(c=>c.disabled=false);pending=false;}
  };
  function drawBag() {
    const n = lines.reduce((sum,line) => sum + line.qty,0);
    count.textContent = n;
    count.hidden = !n;
    $('.bag-toggle').setAttribute('aria-label', 'Open collection bag, ' + n + ' items');
    checkout.hidden = !n;
    order.hidden=!n||!connected;
    if(connected) {
      checkout.textContent='Ask on WhatsApp instead';
      checkout.classList.add('secondary');
    }
    const list = $('.bag-lines');
    list.replaceChildren();
    for (const line of lines) {
      const row = document.createElement('div');
      row.innerHTML = '<div class="product-render" aria-hidden="true"></div><div><strong></strong><p></p></div><button type="button">Remove</button>';
      row.querySelector('.product-render').dataset.art = line.item.art;
      row.querySelector('strong').textContent = line.qty + ' × ' + line.item.name;
      row.querySelector('p').textContent = line.note;
      row.querySelector('button').onclick = () => {
        changed();
        lines.splice(lines.indexOf(line),1);
        drawBag();
      };
      list.append(row);
    }
    const known = lines.every(line => Number.isSafeInteger(line.item.price));
    const total = lines.reduce((sum,line) => sum + line.qty * line.item.price,0);
    $('[data-bag-total]').textContent = !n ? 'Your bag is empty.' : known
      ? 'Estimated total · ' + money(total) : 'Ask us for the total and availability.';
  }
  function open() { drawBag(); bag.showModal(); }
  $('.bag-toggle').onclick = open;
  bag.querySelector('.shop-close').onclick = () => bag.close();
  $('[data-continue]').onclick = () => { bag.close(); location.hash = 'products'; };
  checkout.onclick = () => {
    if (lines.length) whatsapp(['Please check these items for collection in Croydon.',
      ...lines.map(({item,qty,note}) => qty + ' × ' + item.name + (note ? ' — ' + note : '')),
      'What would the total be and when could I collect?']);
  };
  return {
    open,
    add(item,qty,note) {
      changed();
      const existing = lines.filter(line => (line.item.id||line.item.art)===(item.id||item.art));
      if (existing.reduce((sum,line) => sum + line.qty,qty) > (item.stock ?? 20)) {
        return 'There are already some in your bag. Reduce the quantity or remove them first.';
      }
      const matching = existing.find(line => line.note === note);
      if (matching) matching.qty += qty;
      else if (lines.length < 8) lines.push({item,qty,note});
      else return 'Your bag has eight lines. Please send this request before adding more.';
    }
  };
}

function setupProducts() {
  const bag = setupBag();
  const grid = $('.shop-grid');
  const filters = $('.shop-filters');
  const search = $('#shop-search');
  const dialog = $('.collect');
  const form = $('#collect-form');
  const { quantity, details } = form.elements;
  let selected;
  let category = 'All';
  function subtotal() {
    $('[data-subtotal]').textContent = selected.price == null || !quantity.validity.valid
      ? 'We’ll confirm the total before collection.' : 'Estimated total · ' + money(selected.price * quantity.valueAsNumber);
  }
  function collect(product) {
    selected = product;
    form.reset();
    dialog.querySelector('.product-render').dataset.art = product.art;
    $('[data-advice]').textContent = advice[product.art] || product.detail;
    quantity.max = product.stock > 0 ? Math.min(20, product.stock) : 20;
    $('#collect-title').textContent = product.name;
    $('[data-summary]').textContent = [money(product.price), availability(product.stock)].join(' · ');
    subtotal();
    dialog.showModal();
  }
  quantity.addEventListener('input', subtotal);
  $('.shop-close').onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    if (event.submitter?.name !== 'direct') {
      const error = bag.add(selected,quantity.valueAsNumber,details.value.trim());
      if (error) { $('[data-subtotal]').textContent = error; return; }
      dialog.close();
      bag.open();
      return;
    }
    whatsapp(['Please check the price and availability for collection in Croydon.',
      quantity.value + ' × ' + selected.name, details.value.trim(), 'When could I collect?']);
  };
  function draw() {
    const query = search.value.trim().toLowerCase();
    const items = products.filter(p => (category === 'All' || category === p.category)
      && [p.name, p.category, p.detail].join(' ').toLowerCase().includes(query));
    for (const button of filters.children) button.setAttribute('aria-pressed', button.textContent === category);
    $('#shop-count').textContent = items.length ? '' : 'No matches. Try another category or search term.';
    grid.replaceChildren();
    for (const product of items) {
      const card = document.createElement('article');
      card.innerHTML = `<div class="shop-art"><div class="product-render" aria-hidden="true"></div></div>
        <div class="shop-info"><h3></h3><p></p><div class="shop-row"><strong></strong><small></small></div>
        <button type="button"></button></div>`;
      card.querySelector('.product-render').dataset.art = product.art;
      card.querySelector('h3').textContent = product.name;
      card.querySelector('p').textContent = product.detail;
      card.querySelector('strong').textContent = money(product.price);
      card.querySelector('small').textContent = availability(product.stock);
      const button = card.querySelector('button');
      button.disabled = product.stock === 0;
      button.textContent = button.disabled ? 'Unavailable' : 'View details  →';
      button.setAttribute('aria-label', button.textContent + ' ' + product.name);
      button.onclick = () => collect(product);
      grid.append(card);
    }
  }
  for (const name of new Set(['All', ...products.map(p => p.category)])) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => { category = name; draw(); };
    filters.append(button);
  }
  reloadProducts=draw;
  search.oninput = draw;
  draw();
}

async function privateRequest(path, body, headers) {
  const response = await fetch(privateApi + path, {
    method:'POST', body, headers, cache:'no-store', credentials:'omit', redirect:'error',
    referrerPolicy:'no-referrer', signal:AbortSignal.timeout(path === '/print' ? 60000 : 12000)
  });
  let result;
  try { result = await response.json(); } catch { result = {}; }
  if (!response.ok) throw Object.assign(new Error('Request failed'), {status:response.status, pages:result.pages});
  return result;
}

function setupPrint(form) {
  const fields = form.elements;
  for (const [name, choices] of Object.entries(printChoices)) {
    for (const option of choices) fields[name].add(new Option(option, option));
  }
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[data-upload-submit]');
  const upload = $('#pdf-options');
  const offline = $('[data-settings-only]');
  if (privateApi) {
    upload.hidden = upload.disabled = false;
    $('[data-print-manual]').hidden = true;
    offline.hidden = $('[data-settings-note]').hidden = false;
    submit.textContent = 'Upload PDF & request printing';
  }
  function job() {
    const { size, colour, sides, finish } = values(form);
    return { size, colour, sides, finish, pages:fields.pages.valueAsNumber, copies:fields.copies.valueAsNumber };
  }
  function update() {
    const request = job();
    const price = printEstimate(request);
    $('[data-print-total]').textContent = !validPrint(request) ? 'Enter whole numbers from 1 to 500.'
      : price == null ? 'Price by request · Ask us to check this job.' : 'Estimated total · ' + money(price);
  }
  function notify(text,state='error') {
    status.dataset.state = state;
    status.textContent = text;
    status.focus({preventScroll:true});
    status.scrollIntoView({block:'nearest'});
  }
  function settingsOnly() {
    const request = job();
    if (!validPrint(request)) {
      fields.pages.reportValidity();
      fields.copies.reportValidity();
      return;
    }
    whatsapp(['Please quote for printing and collection.', request.pages + ' pages × ' + request.copies + ' copies',
      request.size, request.colour, request.sides, request.finish]);
  }
  offline.onclick = settingsOnly;
  let submission;
  form.oninput = () => { submission = null; status.textContent = ''; update(); };
  window.addEventListener('pagehide', () => {
    fields.pdf.value = fields.phone.value = '';
    submission = null;
  });
  update();
  form.onsubmit = async event => {
    event.preventDefault();
    const request = job();
    if (!validPrint(request) || submit.disabled) return;
    if (!privateApi) return settingsOnly();
    const file = fields.pdf.files[0];
    if (!file || !file.size || file.size > 10000000 || !/\.pdf$/i.test(file.name)) {
      return notify('Select a PDF of up to 10 MB.');
    }
    const phone = fields.phone.value.trim();
    if (!/^\+?[0-9 ()-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g,''))) {
      return notify('Check your collection phone number.');
    }
    submit.disabled = offline.disabled = true;
    const inputs = [...form.querySelectorAll('input,select')];
    for (const input of inputs) input.disabled = true;
    notify('Uploading your PDF…','pending');
    try {
      if (!(await file.slice(0,5).text()).startsWith('%PDF-')) return notify('Please choose a PDF document.');
      submission ??= crypto.randomUUID();
      const body = new Blob([JSON.stringify({...request,phone,submission}), '\n', file]);
      const result = await privateRequest('/print',body,{'Content-Type':'application/octet-stream'});
      if (!/^[a-f0-9]{16}$/.test(result.reference)) throw new Error();
      submission = null;
      form.reset();
      notify('Print request received · ' + result.reference.toUpperCase() +
        '. Keep this reference. Wait for us to confirm the price and collection time before travelling.','success');
    } catch (error) {
      if (error.status === 422 && Number.isSafeInteger(error.pages)) {
        notify('We counted ' + error.pages + ' pages. Change the page count to review your price, then upload again.');
      } else if ([400,413,415,422].includes(error.status)) {
        notify('Use a standard PDF up to 10 MB without a password, forms, scripts or attached files. Try saving a flat PDF first.');
      } else if ([429,503].includes(error.status)) {
        notify('Online printing is busy. Try later or ask on WhatsApp without attaching your document.');
      } else {
        notify('We couldn’t confirm your upload. Call 07337 323727 before sending another request.');
      }
    } finally {
      for (const input of inputs) input.disabled = false;
      submit.disabled = offline.disabled = false;
      update();
    }
  };
}

function setupTracking(form) {
  if (!privateApi) return;
  form.hidden = false;
  $('[data-track-manual]').hidden = true;
  $('[data-track-help]').textContent = 'Use the private code issued when you left your device. An enquiry reference won’t work. Call us if you need help.';
  const output = form.querySelector('output');
  const code = form.elements.code;
  const submit = form.querySelector('[type=submit]');
  const live = $('[data-live-check]');
  const last = $('[data-last-checked]');
  const stages = ['Device received','Waiting for parts','Being repaired','Ready for collection','Collected'];
  let token, timer, expiry, generation = 0;
  function clear() {
    generation++;
    clearTimeout(timer);
    clearTimeout(expiry);
    output.textContent = last.textContent = token = '';
    output.hidden = live.hidden = true;
    submit.disabled = code.disabled = false;
    submit.hidden = code.closest('label').hidden = false;
    showRepairStage();
  }
  function hide() { form.reset(); }
  form.onreset = clear;
  window.addEventListener('pagehide',hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  async function check(id) {
    if (generation !== id || !token) return;
    try {
      const reply = await privateRequest('/track', token, {'Content-Type':'text/plain'});
      if (generation !== id) return;
      if (!stages.includes(reply.status)) throw new Error();
      output.textContent = reply.status;
      showRepairStage(reply.status);
      live.hidden = false;
      submit.hidden = code.closest('label').hidden = true;
      const time = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
      last.textContent = 'Checked at ' + time + ' · Refreshes every 30 seconds for up to 5 minutes. Switching tabs clears your result.';
      timer = setTimeout(() => check(id),30000);
    } catch (error) {
      if (generation !== id) return;
      clear();
      output.hidden = false;
      output.textContent = error.status === 429 ? 'Please wait a minute before checking again.' :
        'Status unavailable. Check your private code or call the shop.';
    }
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (submit.disabled) return;
    clear();
    const value = code.value.replace(/[\s-]/g,'').toLowerCase();
    output.hidden = false;
    if (!/^[0-9a-f]{32}$/.test(value)) {
      output.textContent = 'Enter all 32 characters from your private repair slip.';
      return;
    }
    token = value;
    code.value = '';
    submit.disabled = code.disabled = true;
    output.textContent = 'Checking…';
    expiry = setTimeout(hide,300000);
    check(generation);
  };
}

function stepProgress(steps, current) {
  steps.forEach((step,i) => {
    step.classList.toggle('passed',i < current);
    if (i === current) step.setAttribute('aria-current','step');
    else step.removeAttribute('aria-current');
  });
}

function showRepairStage(status) {
  const current = ['Device received','Waiting for parts','Being repaired','Ready for collection','Collected'].indexOf(status);
  stepProgress(document.querySelectorAll('.progress-card li'),current);
  $('[data-progress-label]').textContent = current === -1 ? 'Repair stages' : 'Current stage';
}

function setupTrade(form) {
  const steps = [...form.querySelectorAll('[data-trade-step]')];
  const previous = $('[data-prev]');
  const next = $('[data-next]');
  let step = 0;
  // Only validate fields on the displayed step. Keep earlier choices in the summary.
  form.noValidate = true;
  function show(index, focus = true) {
    step = index;
    steps.forEach((el,i) => { el.hidden = step !== i; });
    stepProgress(form.querySelectorAll('.trade-steps li'),step);
    previous.hidden = !step;
    next.textContent = step === 2 ? (connected?'Request valuation':'Request valuation on WhatsApp') : 'Continue →';
    $('#value-contact').hidden=form.elements.phone.disabled=!connected||step!==2;
    $('[data-value-chat]').hidden=!connected||step!==2;
    if (step === 2) {
      const list = $('.trade-review');
      list.replaceChildren();
      const data = values(form);
      const labels = {intent:'Request',model:'Phone',storage:'Storage',condition:'Condition',notes:'Notes'};
      for (const [key,label] of Object.entries(labels)) {
        const name = document.createElement('dt');
        const value = document.createElement('dd');
        name.textContent = label;
        value.textContent = data[key].trim() || '—';
        list.append(name,value);
      }
    }
    const title = steps[step].querySelector('h3');
    title.tabIndex = -1;
    if (focus) title.focus();
  }
  const status=$('[data-value-message]');
  let submission;
  form.oninput=()=>{submission=null;status.textContent='';};
  const byChat=()=>{
    const data=values(form);
    whatsapp(['Please value my phone.',data.intent,data.model,data.storage,data.condition,data.notes]);
  };
  $('[data-value-chat]').onclick=byChat;
  previous.onclick = () => show(step-1);
  form.onsubmit = async event => {
    event.preventDefault();
    for (const field of steps[step].querySelectorAll('select,input,textarea')) {
      if (!field.reportValidity()) return;
    }
    if (step < 2) return show(step+1);
    if(!connected)return byChat();
    const data=values(form);
    data.phone=data.phone.trim();
    if(!validNumber(data.phone))return report(status,'Enter a phone number so we can contact you, or use WhatsApp instead.');
    submission??=crypto.randomUUID();
    const controls=[next,previous,form.elements.phone,$('[data-value-chat]')];
    controls.forEach(c=>c.disabled=true);
    try {
      const result=await request('valuation',data,submission);
      if(!/^[a-f0-9]{16}$/.test(result.reference))throw Error();
      submission=null;form.reset();show(0,false);
      report(status,'Valuation requested · '+result.reference.toUpperCase()+'. We’ll call you to discuss your phone.');
    }catch(err){report(status,saveError(err));}
    finally{controls.forEach(c=>c.disabled=false);form.elements.phone.disabled=step!==2;}
  };
  window.addEventListener('pagehide',()=>{form.reset();submission=null;show(0,false);status.textContent='';});
  show(0,false);
}

function setupShop() {
  const panels = [...document.querySelectorAll('[data-panel]')];
  const intro = $('.store-intro');
  function showService(event) {
    const active = panels.find(p => '#' + p.dataset.panel === location.hash);
    const current = active?.dataset.panel || 'home';
    intro.hidden = Boolean(active);
    $('.back-home').hidden = !active;
    for (const panel of panels) panel.hidden = panel !== (active || panels[0]);
    for (const link of document.querySelectorAll('[data-view]')) {
      if (link.dataset.view === current) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if (current !== 'track') $('#track-form').reset();
    if (event) {
      window.scrollTo({top:0,behavior:'instant'});
      const heading = (active || intro).querySelector('h1,h2');
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  }
  window.addEventListener('hashchange',event=>{
    showService(event);
    if(['#products','#repair','#home'].includes(location.hash))syncPrices();
  });
  setupProducts();
  setupPrint($('#print-form'));
  setupTracking($('#track-form'));
  setupTrade($('#trade-form'));
  showService();
}

setupRepair($('#repair-form'));
if ($('.shop-content')) setupShop();

syncPrices();
