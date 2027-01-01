// A public reference links retries and follow-ups. It never authorises access.
export function makeEnquiryReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(-6).toUpperCase().padStart(6, '0');
  return 'MHC-' + date + '-' + random;
}

const draftKeys = new WeakMap();
export function repairReference(form, data) {
  if (data) {
    const key = JSON.stringify(['brand','model','otherModel','model_code','network_variant',
      'issue','request_type','screen_type','frame_option','preference','visit']
      .map(k => String(data[k] || '').trim()));
    if (draftKeys.has(form) && draftKeys.get(form) !== key) delete form.dataset.repairRef;
    draftKeys.set(form, key);
  }
  return form.dataset.repairRef ||= makeEnquiryReference();
}

export const screenIssue = 'Screen replacement enquiry';

export function modelCode(input = '') {
  const code = input.trim().toUpperCase().replace(/^SM[ -]?/, 'SM-');
  if (!code) return '';
  return /^SM-[A-Z]\d{3}[A-Z0-9]{0,4}(?:\/DSN?)?$/.test(code) ? code : null;
}

// One description for the shop, repair form, collection bag and fallback drafts.
// Restrict the output to device and part choices, never contact fields.
export function samsungRequest(data) {
  if (!data.request_type) return { fields: {}, lines: [] };
  const screen = data.issue === screenIssue;
  const fields = {
    request_type: data.request_type,
    model_code: modelCode(data.model_code) || '',
    network_variant: data.network_variant,
    part_type: screen ? 'Screen' : data.issue.replace(/ (repair )?enquiry$/, '')
  };
  if (screen) {
    fields.screen_type = data.screen_type;
    fields.frame_option = data.frame_option;
  }
  const lines = [
    'Request: ' + fields.request_type,
    'Part / fault: ' + fields.part_type,
    'Model code: ' + (fields.model_code || 'Please check'),
    'Phone version: ' + fields.network_variant
  ];
  if (screen) lines.push('Screen: ' + fields.screen_type, 'Frame: ' + fields.frame_option);
  lines.push('Please confirm compatibility, part type, availability and ' +
    (fields.request_type === 'Part only' ? 'price without fitting.' : 'total price including fitting.'));
  return { fields, lines };
}

// Keep contact information and free-form fault notes out of WhatsApp URLs.
export function repairDraft(data, reference) {
  const device = [data.brand === 'Other' ? '' : data.brand,
    data.model === 'other' ? 'Model to confirm' : data.model].filter(Boolean).join(' ');
  const part = data.request_type === 'Part only';
  const lines = ['Hi MH Connect, please quote for ' + device + '.', 'Reference: ' + reference,
    data.issue, ...samsungRequest(data).lines];
  if (!part && data.preference) lines.push('Preference: ' + data.preference);
  if (data.visit) lines.push('Preferred visit (please confirm): ' + data.visit);
  if (data.model === 'other') lines.push('I will add the exact model in this chat.');
  if (!data.request_type) lines.push('Please confirm the price and availability before I travel.');
  return lines.join('\n');
}

// An HTTP success alone is not proof that staff can see a saved enquiry.
export async function repairOutcome(response, reference) {
  if (!response.ok) return 'failed';
  let body;
  try { body = await response.json(); } catch { return 'pending'; }
  if (body?.ok === false || body?.success === false || body?.saved === false || body?.error) return 'failed';
  if (body?.reference && body.reference !== reference) return 'failed';
  return body?.saved === true && body.reference === reference ? 'saved' : 'pending';
}
