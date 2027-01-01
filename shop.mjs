import { makeEnquiryReference, repairReference, repairDraft, samsungRequest, screenIssue, modelCode } from './enquiry.mjs?v=20270101-reply1';
import { products, models, repairPrices, privateApi } from './shop-data.mjs?v=20270101-galaxy1';
import { money, availability, repairEstimate, printChoices, printEstimate, validPrint, matchesProduct, screenModels, galaxyModels } from './shop-logic.mjs?v=20270101-galaxy1';

const $ = selector => document.querySelector(selector);
const values = form => Object.fromEntries(new FormData(form));
const chatLink = (service, lines, label) => {
  const message = ['Hi MH Connect,', ...lines].join('\n');
  const link = document.createElement('a');
  link.href = 'https://wa.me/447337323727?text=' + encodeURIComponent(message);
  link.dataset.location = 'shop_' + service;
  link.textContent = label;
  link.className = 'btn btn-gold full';
  return link;
};

// Use the site's consent-aware click tracker. Never send customer notes to analytics.
const whatsapp = (service, lines) => {
  document.dispatchEvent(new CustomEvent('mh-shop-chat', { detail: service }));
  window.location.assign(chatLink(service, lines, '').href);
};

function setupGalaxy(form, panel) {
  const { model_code: code, issue, model, network_variant: network, screen_type: display, frame_option: frame } = form.elements;
  const options = panel.querySelector('[data-display-options]');
  const clearDevice = () => {
    code.value = '';
    network.selectedIndex = display.selectedIndex = frame.selectedIndex = 0;
    code.setCustomValidity('');
  };
  model.addEventListener('change', clearDevice);
  function update(active) {
    panel.hidden = panel.disabled = !active;
    const screen = active && issue.value === screenIssue;
    options.hidden = display.disabled = frame.disabled = !screen;
    if (!screen) display.selectedIndex = frame.selectedIndex = 0;
    const invalid = active && modelCode(code.value) === null;
    code.setCustomValidity(invalid ? 'Enter an SM- model code or leave it blank. Do not enter an IMEI.' : '');
    code.setAttribute('aria-invalid', String(invalid));
    panel.querySelector('small').textContent = invalid
      ? 'Use the SM- code only, e.g. SM-A155F. Leave blank if unsure.'
      : hint;
  }
  const hint = panel.querySelector('small').textContent;
  return { update, clearDevice };
}

function setupRepair(form) {
  const galaxy = setupGalaxy(form, form.querySelector('.galaxy-options'));
  const message = form.elements.message;
  const originalHint = message.placeholder;
  const { brand, model, otherModel, visit } = form.elements;
  for (const name of Object.keys(models)) brand.add(new Option(name, name));
  const quick = chatLink('repair_quote', [], 'Ask for a quote on WhatsApp');
  quick.hidden = true;
  const preview = document.createElement('details');
  const caption = document.createElement('summary');
  const draft = document.createElement('p');
  caption.style.cursor = 'pointer';
  draft.style.whiteSpace = 'pre-line';
  preview.append(caption, draft);
  const hint = document.createElement('small');
  hint.textContent = 'WhatsApp opens a draft. Press Send there, or use the form below. You only need one route.';
  $('[data-repair-total]').after(preview,quick,hint);
  function refreshModels() {
    galaxy.clearDevice();
    form.elements.request_type.value = 'Fitted repair';
    delete form.dataset.repairRef;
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
    const samsung = brand.value === 'Samsung';
    galaxy.update(samsung);
    const request = values(form);
    const partOnly = request.request_type === 'Part only';
    form.querySelector('[data-issue-label]').textContent = partOnly ? 'Which part do you need?' : 'What happened?';
    message.placeholder = partOnly ? 'e.g. Black frame, for collection without fitting.' : originalHint;
    form.querySelector('button[type=submit]').textContent = partOnly ? 'Request a parts quote' : 'Request quote or booking';
    const price = repairEstimate(repairPrices, request);
    $('[data-repair-total]').textContent = !request.model || !request.issue
      ? 'Choose a model and fault for an estimate.'
      : samsung ? (partOnly ? 'Part only' : 'Fitted repair') + ' · We’ll confirm the part type, availability and price before you travel.'
      : price ? 'Estimated repair cost · ' + money(price) : 'Price on request · We’ll check parts and send a quote.';
    quick.hidden = !request.model || !request.issue || (custom && !otherModel.value.trim()) || !form.elements.model_code.validity.valid;
    preview.hidden = hint.hidden = quick.hidden;
    if (!quick.hidden) {
      const ref = repairReference(form,request);
      caption.textContent = 'Preview WhatsApp message · ' + ref;
      draft.textContent = repairDraft(request,ref);
      quick.href = 'https://wa.me/447337323727?text=' + encodeURIComponent(draft.textContent);
      quick.target = '_blank';
      quick.rel = 'noopener noreferrer';
    } else {
      quick.removeAttribute('href');
      preview.open = false;
      draft.textContent = '';
    }
    visit.min = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/London'}).format(new Date());
    const sunday = visit.valueAsDate?.getUTCDay() === 0;
    visit.setCustomValidity(sunday ? 'The shop is closed on Sundays. Choose Monday to Saturday.' : '');
  }
  brand.addEventListener('change', refreshModels);
  model.addEventListener('change', () => { delete form.dataset.repairRef; });
  form.addEventListener('change', refresh);
  form.addEventListener('input', refresh);
  form.addEventListener('reset', () => queueMicrotask(() => { refreshModels(); refresh(); }));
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
  let bagReference;
  const bag = $('.bag-dialog');
  const count = $('[data-count]');
  const checkout = $('[data-checkout]');
  function drawBag() {
    const n = lines.reduce((sum,line) => sum + line.qty,0);
    count.textContent = n;
    count.hidden = !n;
    $('.bag-toggle').setAttribute('aria-label', 'Open collection bag, ' + n + ' items');
    checkout.hidden = !n;
    const list = $('.bag-lines');
    list.replaceChildren();
    for (const line of lines) {
      const row = document.createElement('div');
      row.innerHTML = '<div class="product-render" aria-hidden="true"></div><div><strong></strong><p></p></div><button type="button">Remove</button>';
      row.querySelector('.product-render').dataset.art = line.item.art;
      row.querySelector('strong').textContent = line.qty + ' × ' + line.item.name;
      row.querySelector('p').textContent = line.note;
      row.querySelector('button').onclick = () => {
        bagReference = undefined;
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
    if (lines.length) whatsapp('bag', ['Please check these items for collection in Croydon.',
      'Reference: ' + (bagReference ||= makeEnquiryReference()),
      ...lines.map(({item,qty,note}) => qty + ' × ' + item.name + (note ? ' — ' + note : '')),
      'What would the total be and when could I collect?']);
  };
  return {
    open,
    add(item,qty,note) {
      const existing = lines.filter(line => line.item === item);
      if (existing.reduce((sum,line) => sum + line.qty,qty) > (item.stock ?? 20)) {
        return 'There are already some in your bag. Reduce the quantity or remove them first.';
      }
      const matching = existing.find(line => line.note === note);
      if (matching) matching.qty += qty;
      else if (lines.length < 8) lines.push({item,qty,note});
      else return 'Your bag has eight lines. Please send this request before adding more.';
      bagReference = undefined;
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
  const detailHint = details.placeholder;
  let selected, directReference;
  const fitLabel = document.createElement('label');
  fitLabel.textContent = 'Exact iPhone model';
  const fit = document.createElement('select');
  fitLabel.append(fit);
  quantity.closest('label').before(fitLabel);
  // Reuse the repair form options so the two entry points ask the same questions.
  const panel = $('#repair-form .galaxy-options').cloneNode(true);
  panel.querySelector('small').id = 'parts-code-hint';
  panel.querySelector('[name=model_code]').setAttribute('aria-describedby', 'parts-code-hint');
  const choices = document.createElement('div');
  choices.className = 'shop-fields';
  choices.innerHTML = '<label>Galaxy model<select name="model" required></select></label>' +
    '<label>Part or fault<select name="issue" required></select></label>';
  const custom = document.createElement('label');
  custom.textContent = 'Exact phone model';
  const other = document.createElement('input');
  other.name = 'otherModel';
  other.maxLength = 70;
  other.required = true;
  other.pattern = '.*\\S.*';
  custom.append(other);
  fitLabel.after(choices, custom, panel);
  const { model, issue } = form.elements;
  for (const option of $('#repair-issue').options) issue.add(option.cloneNode(true));
  issue.options[0].text = 'Choose part';
  const galaxy = setupGalaxy(form, panel);
  function syncParts() {
    const active = Boolean(selected.series);
    choices.hidden = model.disabled = issue.disabled = !active;
    custom.hidden = other.disabled = !active || model.value !== 'other';
    galaxy.update(active);
  }
  form.addEventListener('input', () => { directReference = undefined; syncParts(); });
  form.addEventListener('change', syncParts);
  let category = 'All';
  function subtotal() {
    $('[data-subtotal]').textContent = selected.price == null || !quantity.validity.valid
      ? 'We’ll confirm the total before collection.' : 'Estimated total · ' + money(selected.price * quantity.valueAsNumber);
  }
  function collect(product) {
    selected = product;
    directReference = undefined;
    form.reset();
    details.placeholder = product.series ? 'e.g. Frame colour or symptoms' : detailHint;
    model.replaceChildren(new Option('Choose model', ''));
    if (product.series) {
      for (const name of galaxyModels(models.Samsung, product.series)) model.add(new Option(name, name));
      model.add(new Option('Other model', 'other'));
      form.elements.request_type.value = 'Part only';
      if (category === 'Screens') issue.value = screenIssue;
    }
    syncParts();
    dialog.querySelector('.product-render').dataset.art = product.art;
    fitLabel.hidden = fit.disabled = !product.fit;
    fit.required = Boolean(product.fit);
    fit.replaceChildren(new Option('Choose your iPhone', ''));
    for (const model of screenModels(models.Apple, product.fit)) fit.add(new Option(model, model));
    $('[data-advice]').textContent = product.series
      ? 'Choose a part or fitted repair. We’ll check compatibility, part type, availability and price.'
      : product.fit
      ? 'Choose your model. Tell us below if you need fitting. We’ll confirm compatibility, price and stock.'
      : product.advice || advice[product.art] || product.detail;
    quantity.max = product.stock > 0 ? Math.min(20, product.stock) : 20;
    $('#collect-title').textContent = product.name;
    $('[data-summary]').textContent = [money(product.price), availability(product.stock)].join(' · ');
    subtotal();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  quantity.addEventListener('input', subtotal);
  $('.shop-close').onclick = () => dialog.close();
  form.onsubmit = event => {
    event.preventDefault();
    const parts = selected.series
      ? [model.value === 'other' ? other.value.trim() : model.value, ...samsungRequest(values(form)).lines]
      : [fit.value];
    const note = [...parts, details.value.trim()].filter(Boolean).join(' · ');
    if (event.submitter?.name !== 'direct') {
      const error = bag.add(selected,quantity.valueAsNumber,note);
      if (error) { $('[data-subtotal]').textContent = error; return; }
      dialog.close();
      bag.open();
      return;
    }
    whatsapp('product', ['Please check the price and availability for collection in Croydon.',
      'Reference: ' + (directReference ||= makeEnquiryReference()), quantity.value + ' × ' + selected.name, note, 'When could I collect?']);
  };
  function draw() {
    const query = search.value.trim().toLowerCase();
    const items = products.filter(p => (category === 'All' || category === p.category || (category === 'Screens' && p.series))
      && matchesProduct(p, query, models.Apple, models.Samsung));
    for (const button of filters.children) button.setAttribute('aria-pressed', button.textContent === category);
    $('#shop-count').textContent = items.length ? '' : 'No matches. Clear the search or ask us about another item.';
    if (!items.length) {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'btn btn-outline';
      reset.textContent = 'Show all products';
      reset.onclick = () => { search.value = ''; category = 'All'; draw(); search.focus(); };
      $('#shop-count').append(document.createElement('br'), reset,
        chatLink('product_request', ['Can you check availability for ' + (query.slice(0,100) || category) + '?'], 'Ask on WhatsApp'));
    }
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
      whatsapp('print', ['Please quote for printing and collection.', request.pages + ' pages × ' + request.copies + ' copies',
        request.size, request.colour, request.sides, request.finish,
        $('[data-print-total]').textContent]);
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
  if (!privateApi) {
    const help = $('[data-track-help]');
    help.textContent = 'Call or message us with your receipt handy. We’ll verify your details before sharing an update. Keep your private code and phone passcode to yourself.';
    help.after(chatLink('repair_status', ['Could you check the status of my repair? I have my receipt ready.'], 'Ask on WhatsApp'));
    return;
  }
  form.hidden = false;
  $('[data-track-manual]').hidden = true;
  $('[data-track-help]').textContent = 'Use the private code issued in store. If you only have an enquiry reference, call us.';
  const result = form.querySelector('output');
  let clearStatus;
  let generation = 0;
  function clear() {
    generation++;
    result.textContent = '';
    result.hidden = true;
    showRepairStage();
  }
  form.onreset = clear;
  const button = form.querySelector('button');
  form.oninput = clear;
  form.onsubmit = async event => {
    event.preventDefault();
    clearTimeout(clearStatus);
    clear();
    const request = generation;
    const code = form.elements.code;
    const token = code.value.toLowerCase();
    code.value = '';
    result.hidden = false;
    button.disabled = code.disabled = true;
    result.textContent = 'Checking…';
    try {
      const reply = await privateRequest('/track', token, {'Content-Type':'text/plain'});
      if (!reply.status) throw new Error();
      if (generation !== request) return;
      result.textContent = reply.status;
      showRepairStage(reply.status);
    } catch {
      if (generation !== request) return;
      result.textContent = 'Status unavailable. Check your code or call the shop.';
    } finally {
      button.disabled = code.disabled = false;
      clearStatus = setTimeout(clear, 60000);
    }
  };
  window.addEventListener('pagehide', () => { form.reset(); result.hidden = true; result.textContent = ''; });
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
    next.textContent = step === 2 ? 'Request valuation on WhatsApp' : 'Continue →';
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
  previous.onclick = () => show(step-1);
  form.onsubmit = event => {
    event.preventDefault();
    for (const field of steps[step].querySelectorAll('select,input,textarea')) {
      if (!field.reportValidity()) return;
    }
    if (step < 2) return show(step+1);
    const data = values(form);
    whatsapp('trade', ['Please value my phone.', data.intent, data.model, data.storage, data.condition, data.notes]);
  };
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
  window.addEventListener('hashchange', showService);
  setupProducts();
  setupPrint($('#print-form'));
  setupTracking($('#track-form'));
  setupTrade($('#trade-form'));
  showService();
}

setupRepair($('#repair-form'));
if ($('.shop-content')) setupShop();
