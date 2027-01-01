import { products, models, repairPrices, privateApi } from './shop-data.mjs';
import { money, availability, repairEstimate, printChoices, printEstimate, validPrint } from './shop-logic.mjs';

const $ = selector => document.querySelector(selector);
const values = form => Object.fromEntries(new FormData(form));
const whatsapp = lines => {
  const message = ['Hi MH Connect,', ...lines].join('\n');
  window.location.assign('https://wa.me/447337323727?text=' + encodeURIComponent(message));
};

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
  refreshModels();
  refresh();
}

function setupProducts() {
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
      card.innerHTML = `<div class="shop-art"><svg viewBox="0 0 200 200" aria-hidden="true"><use/></svg></div>
        <div class="shop-info"><h3></h3><p></p><div class="shop-row"><strong></strong><small></small></div>
        <button type="button"></button></div>`;
      card.querySelector('use').setAttribute('href', new URL('./assets/shop.svg', import.meta.url).href + '#' + product.art);
      card.querySelector('h3').textContent = product.name;
      card.querySelector('p').textContent = product.detail;
      card.querySelector('strong').textContent = money(product.price);
      card.querySelector('small').textContent = availability(product.stock);
      const button = card.querySelector('button');
      button.disabled = product.stock === 0;
      button.textContent = button.disabled ? 'Unavailable' : product.stock > 0 ? 'Click & collect →' : 'Check & collect';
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
  search.oninput = draw;
  draw();
}

async function privateRequest(path, body, headers) {
  const response = await fetch(privateApi + path, {
    method: 'POST', body, headers, cache: 'no-store', credentials: 'omit', redirect: 'error',
    referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error('Request failed');
  return response.json();
}

function setupPrint(form) {
  const fields = form.elements;
  for (const [name, choices] of Object.entries(printChoices)) {
    for (const option of choices) fields[name].add(new Option(option, option));
  }
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('button');
  const upload = $('#pdf-options');
  if (privateApi) {
    upload.hidden = upload.disabled = false;
    $('[data-print-manual]').hidden = true;
    submit.textContent = 'Upload PDF & request printing';
  }
  function job() {
    const { size, colour, sides, finish } = values(form);
    return { size, colour, sides, finish, pages: fields.pages.valueAsNumber, copies: fields.copies.valueAsNumber };
  }
  function update() {
    const request = job();
    const price = printEstimate(request);
    $('[data-print-total]').textContent = !validPrint(request) ? 'Enter whole numbers from 1 to 500.'
      : price == null ? 'Price by request · Ask us to check this job.' : 'Estimated total · ' + money(price);
  }
  form.oninput = update;
  update();
  form.onsubmit = async event => {
    event.preventDefault();
    const request = job();
    if (!validPrint(request) || submit.disabled) return;
    if (!privateApi) {
      whatsapp(['Please quote for printing and collection.', request.pages + ' pages × ' + request.copies + ' copies',
        request.size, request.colour, request.sides, request.finish]);
      return;
    }
    const file = fields.pdf.files[0];
    if (!file || file.size > 10000000 || !(await file.slice(0,5).text()).startsWith('%PDF-')) {
      status.textContent = 'Select a PDF of up to 10 MB.';
      return;
    }
    if (!/^\+?[0-9 ()-]+$/.test(fields.phone.value) || !/^\d{10,15}$/.test(fields.phone.value.replace(/\D/g,''))) {
      status.textContent = 'Check your collection phone number.';
      return;
    }
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = 'Uploading your PDF…';
    try {
      const body = new Blob([JSON.stringify({...request, phone: fields.phone.value}), '\n', file]);
      const result = await privateRequest('/print', body, {'Content-Type': 'application/octet-stream'});
      if (!/^[a-f0-9]{16}$/.test(result.reference)) throw new Error();
      status.textContent = 'Request received · ' + result.reference + '. Wait for price and collection confirmation.';
      form.reset();
      update();
    } catch {
      status.textContent = 'We couldn’t confirm your upload. Call 07337 323727 before retrying.';
    } finally { submit.disabled = false; }
  };
}

function setupTracking(form) {
  if (!privateApi) return;
  form.hidden = false;
  $('[data-track-manual]').hidden = true;
  $('[data-track-help]').textContent = 'Use the private code issued in store. If you only have an enquiry reference, call us.';
  const result = form.querySelector('output');
  let clearStatus;
  const button = form.querySelector('button');
  form.oninput = () => { result.hidden = true; result.textContent = ''; };
  form.onsubmit = async event => {
    event.preventDefault();
    clearTimeout(clearStatus);
    const code = form.elements.code;
    const token = code.value.toLowerCase();
    code.value = '';
    result.hidden = false;
    button.disabled = code.disabled = true;
    result.textContent = 'Checking…';
    try {
      const reply = await privateRequest('/track', token, {'Content-Type':'text/plain'});
      if (!reply.status) throw new Error();
      result.textContent = reply.status;
    } catch {
      result.textContent = 'Status unavailable. Check your code or call the shop.';
    } finally {
      button.disabled = code.disabled = false;
      clearStatus = setTimeout(() => { result.hidden = true; result.textContent = ''; }, 60000);
    }
  };
  window.addEventListener('pagehide', () => { form.reset(); result.hidden = true; result.textContent = ''; });
}

function setupShop() {
  const panels = [...document.querySelectorAll('[data-panel]')];
  function showService() {
    const current = panels.find(p => '#' + p.dataset.panel === location.hash) || panels[0];
    for (const panel of panels) panel.hidden = panel !== current;
    for (const link of document.querySelectorAll('.shop-menu a')) {
      if (link.hash === '#' + current.dataset.panel) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if (current.dataset.panel !== 'track') {
      $('#track-form').reset();
      $('#track-form output').textContent = '';
      $('#track-form output').hidden = true;
    }
  }
  window.addEventListener('hashchange', showService);
  showService();
  setupProducts();
  setupPrint($('#print-form'));
  setupTracking($('#track-form'));
  $('#trade-form').onsubmit = event => {
    event.preventDefault();
    const data = values(event.currentTarget);
    whatsapp(['Please value my phone.', data.intent, data.model, data.storage, data.condition, data.notes]);
  };
}

setupRepair($('#repair-form'));
if ($('.shop-menu')) setupShop();
