// The staging server handles one fixed fictional enquiry per process.
let pending;
export function submitOnce(endpoint, body, send = fetch) {
  if (!pending) {
    pending = save(endpoint, body, send).finally(() => { pending = undefined; });
  }
  return pending;
}

async function save(endpoint, body, send) {
  const response = await send(endpoint, {
    method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(18000)
  });
  if (!response.ok) throw Error('Webhook failed');
  const result = await response.json();
  if (result.saved !== true || result.reference !== body.get('reference')) {
    throw Error('Save unconfirmed');
  }
  return {saved: true, reference: result.reference};
}
