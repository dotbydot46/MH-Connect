# V8.1 live setup

The active standalone project is MH Connect V8.1 – Website enquiries in the shop Google account. Its versioned deployment receives form submissions. The Website Leads spreadsheet stays private. The separate V6 and V7 staging workbooks are for practice. Do not route live data to them.

New lead alerts go to the shop inbox with a 15-minute cooldown. The daily trigger checks due leads during the 9 am London hour. Blank follow-up dates count as due on active records. Enter an approved price in P to prepare a reply in Q. Editing an earlier field clears the draft. Check the recipient and send it manually. Direct WhatsApp links and Express Printing drafts do not save a lead or upload files.

The repository script below is the alternative bound-sheet template. Do not replace the standalone deployment with it.

# V6 website enquiries

The web forms share one Google Apps Script collector. Direct WhatsApp links and the file-free shop calculator open drafts only. No n8n subscription or paid messaging API is required.

## Before release

1. Use a private MH Connect spreadsheet. Keep staging separate from real customers. In Extensions → Apps Script, install automation/google-apps-script.gs in a dedicated bound project. Back up any previous code first.
2. Run setupLeadSheet as the shop account. Check Website Leads columns A–Q. The spreadsheet ID stays in Script Properties.
3. Deploy a versioned web app running as the owner with access for public form submissions. Keep spreadsheet sharing restricted. Use the deployed /exec URL in LEAD_CAPTURE_ENDPOINT in script.js only after checking the destination. Empty means direct contact fallback only.
4. Run node tests/v6-leads.mjs. Submit a synthetic repair and a printing enquiry on a staging page. Verify matching references and one row per reference. Test an offline submission and direct WhatsApp fallback. Never deploy the website with an empty endpoint or an unverified tracker.
5. Only after shop approval set STAFF_EMAIL in Script Properties to the internal inbox. New lead alerts contain a reference only, grouped by a 15 minute cooldown. Check the sheet for all entries. For reminders run createDailyDigestTrigger once. It runs in the 9 am London hour. Clear STAFF_EMAIL to stop email. Remove the scheduled trigger when unused.

## At the counter

Check the matching reference before replying. A WhatsApp draft does not confirm the customer pressed Send. Update status in C and set a follow-up date in N. Active rows with a blank or due date appear in the digest. Use real date cells. Keep notes in O. Enter an approved selling price in pounds in P, select that row, then choose MH Connect → Prepare selected quote. Review Q and paste into the correct chat manually. Mark Quoted only after sending. Editing the row clears old drafts. No automatic customer or supplier messages.

## Data and safety rules

- Keep the Sheet private and use two-step verification on the Google account.
- Never add Google credentials, customer exports or private Sheet URLs to the public repository.
- Store only the details needed to answer and manage an enquiry.
- Do not send document files through the lead endpoint; printing files should continue through the agreed email or WhatsApp route.
- Delete enquiries when they are no longer required for service, accounting, warranty or legal records.
- Test the flow after any form or Sheet-column change.

## Measurement connection

Google Analytics 4 is connected through measurement ID `G-GKG8YE4YRN`. It loads only after the visitor allows analytics and records privacy-conscious events for WhatsApp, calls, email, directions and generated leads. Form content, contact details and enquiry references are not sent to Analytics. The privacy notice and footer privacy control explain and manage this choice.
