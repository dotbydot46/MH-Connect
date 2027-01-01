# MH Connect enquiry automation

The website creates a unique reference, adds the enquiry to the private MH Connect lead Sheet and opens a structured WhatsApp message without asking the customer to complete a second form.

## Recommended flow

1. A customer completes a short service form.
2. The website creates an `MHC-YYYYMMDD-XXXXXX` reference.
3. WhatsApp opens with the service details and reference.
4. A matching draft lead is added to the `Website Leads` sheet.
5. Staff update the lead through `New → Quoted → Booked → In progress → Ready → Collected → Review requested`.
6. A daily email lists active enquiries that still need attention.

## Reconnect or replace the private Google Sheet

1. Create a private Google Sheet for MH Connect leads.
2. Open **Extensions → Apps Script** from that Sheet.
3. Replace the editor contents with `automation/google-apps-script.gs`.
4. Leave `SPREADSHEET_ID` unchanged. The setup function securely records the bound Sheet ID for the web app.
5. Run `setupLeadSheet` once and approve the requested permissions.
6. Use **Deploy → New deployment → Web app**. Run as the owner and choose the narrowest access setting that still accepts public website submissions.
7. If the deployment URL changes, replace `LEAD_CAPTURE_ENDPOINT` near the top of `script.js`.
8. Submit one test enquiry and confirm the website reference matches the new Sheet row.
9. Run `createDailyDigestTrigger` only if the 9 AM follow-up email is wanted.

The deployed collector validates the original `/MH-Connect/` source prefix. `getLeadSourcePage()` in `script.js` preserves that value when the site is served from the custom domain, so the existing deployment URL keeps working. If the collector is later changed to accept root-domain paths directly, create a new Apps Script deployment version and submit a test enquiry before removing this compatibility mapping.

## Manual follow-up after this reliability update

The website changes work with the current live Google Sheet deployment. Extra payload fields such as `formStartedAt` are ignored until Apps Script is updated.

To turn on the server-side spam guards:

1. Open the private MH Connect Leads Sheet.
2. Open **Extensions → Apps Script**.
3. Replace the script with the latest `automation/google-apps-script.gs`.
4. Use **Deploy → Manage deployments → Edit → New version → Deploy**. Keep the existing web app URL if it is unchanged.
5. Submit one real test enquiry and confirm the Sheet still receives the `MHC-…` reference.

Until that redeploy, client-side honeypot, timing, validation and cooldown checks still run. The live collector continues to accept the existing payload shape.

Repair enquiries go to n8n. With the private service configured they also enter the staff inbox with the same enquiry reference. Google Sheets handles the other enquiry forms. The website now sends `reference` and `enquiry_reference`, and also puts the same `MHC-…` value at the top of `message` so the current workflow can keep working without a mapping change. If you want n8n to reject bursts or incomplete payloads, add a Rate Limit or IF validation node on `repair-lead-capture`. That n8n edit is optional and is not required for the website update.

## Data and safety rules

- Keep the Sheet private and use two-step verification on the Google account.
- Never add Google credentials, customer exports or private Sheet URLs to the public repository.
- Store only the details needed to answer and manage an enquiry.
- Do not send document files through the lead endpoint; printing files should continue through the agreed email or WhatsApp route.
- Delete enquiries when they are no longer required for service, accounting, warranty or legal records.
- Test the flow after any form or Sheet-column change.

## Measurement connection

Google Analytics 4 is connected through measurement ID `G-GKG8YE4YRN`. It loads only after the visitor allows analytics and records privacy-conscious events for WhatsApp, calls, email, directions and generated leads. Form content, contact details and enquiry references are not sent to Analytics. The privacy notice and footer privacy control explain and manage this choice.


## Service desk

See [the service desk guide](private-service/hosted/README.md) for customer requests, reservations, check-in, repair updates and print queue expiry. Those features depend on the hosted configuration. The n8n workflow and optional Google digest have independent deployments. The Google digest does not cover the private queue. Never include PDFs or private tracking codes in a lead payload.
