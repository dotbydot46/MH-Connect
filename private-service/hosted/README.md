# MH Connect service desk

## Counter routine

Sign in at /staff/ from a shop device. Use a separate staff password, never a personal mailbox password. The desk signs out after 15 minutes without interaction and on navigation away. Only authenticated, verified and approved accounts can request records. Check the queue regularly during opening hours. It refreshes every minute when visible. There are no email or text alerts.

- Use **Catalogue** to add products and enter retail prices in pounds. Keep names distinct. Enter all units physically present, including reservations. Update physical stock for counter sales. The public shop shows the remaining amount on its next load. If an item is missing a price, use the enquiry route. A repair estimate requires a matching brand, model, fault and part option.
- In **Requests**, call the customer to confirm price and availability. **Reserve** sets items aside and reduces the available count for 48 hours. **Collected** removes the sale from the physical count. **Release hold** or expiry returns items to availability. Only use **Collected** for paid handovers. Record payment in the till separately. Requests for unpriced items require a manual check.
- A valuation is a request for the shop to inspect the phone. Call the customer to discuss the offer and close the request when finished. For repairs, match the reference with n8n, agree an appointment, choose **Book** and use **Check in** at handover. Close unwanted or duplicate requests. New requests expire in seven days and booked requests in 30 days. Keep records required for a sale separately.
- For a device received at the shop, choose **Check in a device**. Write its reference on the internal repair sheet. Print the private slip for the customer or copy the code directly to them. Close the slip. No code is issued for a quote request alone.
- Find the reference under **Repairs**, choose a new stage and save. Changes reach an open tracking page on its next 30-second refresh. Customers re-enter their private code after leaving the page or after five minutes. Staff must record real changes. Never mark a repair ready before inspection.
- After checking identity, use **Revoke** for a lost code and issue a fresh repair, restoring the correct stage. Mark a collected repair **Collected**. Tracking expires after 24 hours for collected devices or 90 days since the last update otherwise.
- For each PDF, call to check the print settings, price and pickup time. Download only to a managed, isolated printing device. Scan before opening and disable scripts. Refuse suspect files. The structural filter is not a malware scanner. Clear downloads, copies, recycle bin and spool files after printing and remove the queue entry. Online access expires after 23 hours 55 minutes. The minute job purges rows. Separate provider backups/logs may have different retention.
- If the service is down, use the phone for tracking and offer printing in person. Do not request sensitive files or status codes through public messages.

## Deployment

Use a separate Supabase project. Inspect grants and extensions first. Apply schema.sql and retention.sql with the database owner. Confirm pg_cron, vault and pgcrypto are available. Verify the cron job ran and expiry works. Do not return the vault key in queries or logs.

Add only the approved lowercase staff address to mh.staff via a private administrator session. Create the matching verified Supabase Auth user in the project through the protected dashboard. Keep credentials outside Git. The first verified sign-in pins the Auth UUID. Disable the row and revoke sessions before changing an account. An unrelated Supabase account or an email typed into a form does not grant access.

Deploy the mh-service edge function with index.ts as the entrypoint. Include service.mjs, operations.mjs, pdf.mjs and copies of the two root files shop-logic.mjs and shop-data.mjs. When bundling, change the two ../../shop- imports to ./shop- in service.mjs and operations.mjs. Use separate configuration and synthetic data for testing. Gateway verify_jwt is off because customers do not sign in. The function verifies the bearer against Auth and checks the session and private staff table for every desk operation. Accept only the production origin. Never place staff data, access tokens or service secrets in frontend code.

Test with synthetic data before enabling. Check request limits, verification, revocation, encryption, expiry and removal. Confirm staff can handle print jobs safely. Set privateApi in shop-data.mjs to the project HTTPS URL followed by /functions/v1/mh-service and publicAuthKey to its publishable key. Restrict the staff CSP connect-src to that project. Version the shop-data import in both clients. Run npm run sync, npm run build and node --test tests/shop.test.mjs. From private-service/hosted/checks run npm ci and node --test queue.test.mjs for the isolated Postgres regression tests. Before disabling the public configuration, finish pending jobs. To restore manual fallbacks, clear both public values and version the imports again.


## Checks before launch

- Run the database tests and browser journeys in isolation. Keep production website configuration blank until the hosted checks pass. Verify a real staff sign-in, a rejected non-staff sign-in, a small synthetic PDF, deletion, expiry, a price change, a collection, a valuation and a tracked repair. Do not test with real customer information.
- Verify the production origin and identity settings separately. Restrict staff sign-in to the approved verified identity. Keep self-registration off after provisioning. Use a dedicated browser profile on managed shop devices. Never upload private credentials to the site repository.
- Verify the retained n8n and Google lead routes in their intended environments. A successful booking message means at least one channel accepted the enquiry. Check the staff inbox and n8n for delivery to both. WhatsApp still requires a person to press Send. Status checks do not send texts or emails.
- Clear test data, enter current shop prices and quantities, and check the launch branch before releasing to the custom domain.
