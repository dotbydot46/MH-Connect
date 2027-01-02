import { money, validPrint, printEstimate } from './shop-logic.mjs?v=20270101-shop2';

export function summary(job) {
  if (!validPrint(job)) return null;
  const duplex = job.sides === 'Double-sided';
  const pages = job.pages * job.copies;
  const sheets = (duplex ? Math.ceil(job.pages / 2) : job.pages) * job.copies;
  const total = printEstimate(job);
  const print = printEstimate({...job, finish: 'No finishing'});
  const finishing = total === null ? null : total - print;
  const base = pages * (job.colour === 'Colour' ? 100 : 50);
  const note = total === null ? 'We’ll check the price for this size or finish.'
    : duplex && job.pages % 2 ? 'The last page of each copy is charged single-sided.'
    : duplex ? 'Each copy starts on a fresh sheet.'
    : pages >= 10 ? '10+ page rate applied. You save ' + money(base - print) + ' on printing.'
    : 'The lower A4 single-sided rate starts at 10 pages across all copies.';
  return {pages, sheets, total, print, finishing, note};
}

export function makeDraft(job, collection, ref) {
  const q = summary(job);
  if (!q) return '';
  return [
    'Hi MH Connect, could you confirm this print request?',
    'Reference: ' + ref,
    job.pages + (job.pages === 1 ? ' page' : ' pages') + ' × ' + job.copies + (job.copies === 1 ? ' copy' : ' copies'),
    [job.size, job.colour, job.sides, job.finish].join(' · '),
    q.sheets + (q.sheets === 1 ? ' sheet' : ' sheets') + ' in total',
    q.total === null ? 'Please quote for this job.' : 'Website estimate: ' + money(q.total),
    'Collection: ' + collection,
    'Please confirm the final price and when I can collect from Lower Addiscombe Road.'
  ].join('\n');
}

export function setupExpress(form, job) {
  const find = key => form.querySelector('[data-' + key + ']');
  const status = form.querySelector('[role=status]');
  const draft = find('draft');
  const email = find('email-print');
  const pickup = form.elements.collection;
  let last;
  function update() {
    const request = job();
    const result = summary(request);
    const key = JSON.stringify([request, pickup.value]);
    if (key === last) return;
    last = key;
    status.textContent = '';
    find('print-actions').hidden = !result;
    find('breakdown').hidden = !result;
    find('print-total').textContent = !result ? 'Check page and copy counts' :
      result.total === null ? 'Quote required' : money(result.total);
    if (!result) {
      draft.value = '';
      email.removeAttribute('href');
      find('rate-note').textContent = 'Enter whole numbers from 1 to 500 in both boxes.';
      return;
    }
    const ref = 'MHC-PRINT-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0');
    find('sheet-count').textContent = result.pages + (result.pages === 1 ? ' page' : ' pages') +
      ' on ' + result.sheets + (result.sheets === 1 ? ' sheet' : ' sheets');
    find('base-cost').textContent = result.total === null ? 'To confirm' : money(result.print);
    find('extra-line').hidden = request.finish === 'No finishing';
    find('extra-cost').textContent = result.finishing === null ? 'To confirm' : money(result.finishing);
    find('rate-note').textContent = result.note;
    draft.value = makeDraft(request, pickup.value, ref);
    email.href = 'mailto:info@mhconnect.uk?subject=' + encodeURIComponent('Print request ' + ref) +
      '&body=' + encodeURIComponent(draft.value);
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('reset', () => queueMicrotask(update));
  window.addEventListener('pageshow', update);
  update();
  const reminder = 'Attach your file in the app and press Send. Wait for our reply before travelling.';
  email.onclick = () => { status.textContent = reminder; };
  form.onsubmit = event => {
    event.preventDefault();
    update();
    if (!draft.value || !form.reportValidity()) return;
    status.textContent = reminder;
    document.dispatchEvent(new CustomEvent('mh-shop-chat', { detail: 'print' }));
    window.location.assign('https://wa.me/447337323727?text=' + encodeURIComponent(draft.value));
  };
  find('copy-print').onclick = async () => {
    const message = draft.value;
    try {
      await navigator.clipboard.writeText(message);
      if (message === draft.value) status.textContent = 'Request copied. Paste it into your message, attach your file and send.';
    } catch {
      form.querySelector('details').open = true;
      draft.focus();
      draft.select();
      status.textContent = 'Copy the selected text, then paste it into WhatsApp or email.';
    }
  };
}
