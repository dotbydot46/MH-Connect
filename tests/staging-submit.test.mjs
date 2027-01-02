import test from 'node:test';
import assert from 'node:assert/strict';
import { submitOnce } from '../scripts/staging-submit.mjs';

test('overlapping submissions share a write and expose only the receipt', async () => {
  const reference = 'MHC-20270102-DEMO42';
  const body = new URLSearchParams({reference});
  let writes = 0;
  const send = async () => {
    writes++;
    return Response.json({saved: true, reference, privateCost: 99});
  };
  const requests = Array.from({length: 10}, () => submitOnce('test', body, send));
  const results = await Promise.all(requests);
  assert.equal(writes, 1);
  for (const result of results) assert.deepEqual(result, {saved: true, reference});
  await assert.rejects(submitOnce('test', body, async () => Response.json({saved: true, reference:'other'})));
  await submitOnce('test', body, send);
  assert.equal(writes, 2);
});
