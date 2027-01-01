# MH Connect repair pilot

Review branch based on feature/samsung-enquiries. No live n8n changes or outbound messages.

## Try it privately
Import repair-drafts-demo.json into a separate n8n workflow and run manually. Manual Trigger starts a local test. The first Code node supplies fictional S24 Ultra data. The second builds drafts for staff review. It has no external actions. The demo is not a webhook or a live integration.

## Staging checks
- Use a separate staging webhook and fictional data. The repair form sends URL-encoded fields. Keep test endpoints and all private records out of public releases.
- Validate fields, reject spam and check reference before writing. Upsert by reference with a unique key in durable storage. Repeated submissions must not create extra records or messages. If a reference already belongs to a different contact, flag it for staff review without exposing that record.
- Feed validated data to the Code node in repair-replies.js. Its output has drafts only. Map the original validated contact and fault notes to private staff fields separately. Never forward those fields to a supplier.
- Respond with HTTP 200 JSON {"saved":true,"reference":"<same enquiry reference>"} only after durable save. A generic HTTP success leaves the form pending. No response implies a confirmed appointment. Keep WhatsApp sending and any purchase manual.
- Test one screen enquiry, a switch to a battery, a missing model, a timeout and a retry on both the shop and repair pages. Verify the private destination contains one record per reference. Treat customer clicks separately from confirmed saves.
- Run node --test tests/*.test.mjs and the full site build before release. Check mobile and desktop WhatsApp previews and email fallback. Verify legacy n8n responses in staging before merging. Never publish the test workflow as a live endpoint.

## Impact to measure
Count unique repair enquiries, time to first reply, quotes accepted, duplicate records and paid repairs. Compare the first 20 requests with a comparable baseline. No business results have been measured yet.
