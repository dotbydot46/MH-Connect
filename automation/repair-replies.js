// n8n Code node. Run once for all items after a repair Webhook.
// This only prepares drafts. Staff must verify the model and approve each quote.
function prepare(body) {
  const ref = body.reference;
  if (!/^MHC-\d{8}-[A-Z0-9]{6}$/.test(ref || '') || typeof ref !== 'string' ||
      (body.enquiry_reference && body.enquiry_reference !== ref)) throw Error('Invalid reference');
  const issues = {
    'Screen replacement enquiry':'screen',
    'Battery replacement enquiry':'battery',
    'Charging port repair enquiry':'charging port',
    'Speaker or microphone enquiry':'speaker or microphone',
    'Back glass or housing enquiry':'back glass or housing',
    'Diagnostic enquiry':'diagnosis'
  };
  const issue = Object.hasOwn(issues,body.repair_issue) ? issues[body.repair_issue] : 'diagnosis';
  const device = String(body.device_model || '').trim();
  const known = /^(?:Samsung Galaxy [AS]\d{2}(?:\+| Ultra| FE| Edge)?|Apple iPhone (?:SE \(202[02]\)|Air|[78]|X[RS]?|1[0-7]e?)(?: Pro Max| Max| Pro| mini| Plus)?)$/.test(device);
  const code = /^SM-[A-Z]\d{3}[A-Z0-9]{0,4}(?:\/DSN?)?$/.test(body.model_code || '') ? body.model_code : '';
  const galaxy = device.startsWith('Samsung ');
  const allowed = (value, choices) => choices.includes(value) ? value : '';
  const type = allowed(body.request_type,['Part only','Fitted repair']) || 'Fitted repair';
  const network = allowed(body.network_variant,['4G','5G']);
  const screen = allowed(body.screen_type,['Samsung service pack','OLED','LCD']);
  const frame = allowed(body.frame_option,['With frame','Without frame']);
  const needsModel = !known || (galaxy && !code);
  const customer = [
    'Thanks for contacting MH Connect. Your reference is ' + ref + '.',
    needsModel ? 'Could you confirm the exact model in Settings → About phone? Please leave out your IMEI, serial number and passcode.'
      : 'We’ll check your ' + (type === 'Part only' ? 'part request' : 'repair request') + ' for the ' + device + '.',
    'Please wait for us to confirm the price and availability before travelling.'
  ].join(' ');
  const choices = [device, galaxy && code, galaxy && network, issue,
    galaxy && issue === 'screen' && screen, galaxy && issue === 'screen' && frame].filter(Boolean);
  const supplier = needsModel || issue === 'diagnosis' ? '' :
    'Hi, please check compatibility, available options, trade price and earliest delivery for ' +
    choices.join(' · ') + '. Price enquiry only. Please do not order.';
  return { reference:ref, stage:needsModel?'Confirm model':supplier?'Check supplier':'Staff review',
    customer_draft:customer, supplier_draft:supplier, approval_required:true };
}
return $input.all().map((item, index) => ({json:prepare(item.json.body || item.json),pairedItem:{item:index}}));
