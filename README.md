# MH Connect website

Official multi-page website for MH Connect, 59 Lower Addiscombe Road, Croydon CR0 6PQ.

Live site: https://mhconnect.uk/

## Customer journey

- Find the correct service quickly.
- Send a structured WhatsApp enquiry with a unique reference.
- Receive price, availability, likely timing and the next step before deciding.
- Return to the warranty and aftercare page when support is needed.
- Leave an honest review after a successful service.

## Main pages

- Home
- Shop, collection bag, repairs, printing, tracking and trade-in
- Phone repairs
- Mobile accessories
- Printing, documents and passport photos
- Watches and jewellery care
- Contact and directions
- Warranty and aftercare
- Review support
- Privacy notice
- Page not found (404)

## Visual policy

All pages share the responsive black and gold design and self-hosted Manrope typography. The two real shop photographs in `assets/photos` show the MH Connect storefront and interior. The WebP illustrations in `assets/shop` and `assets/services` were generated for the website. They illustrate services and product categories. They do not verify inventory, premises or staff.

All public pages share `site.css`; page-specific override stylesheets are not used. GitHub Pages serves the root HTML files on `main` directly. Vite is used for local preview and build checks only.

Shared header, footer, cache-busting asset versions, social tags and FAQ JSON-LD are kept in sync from:

- `partials/header.html`
- `partials/info.html` for the shop details strip on service pages
- `partials/store-intro.html` for the home and shop introduction
- `partials/footer.html`
- `partials/asset-version.txt`

After editing those files, write the result into the root HTML pages:

```sh
npm install
npm run sync
npm run check
npm run dev
npm run build
```

## Operations and automation

See `GROWTH_SYSTEM.md` for the customer and staff workflow. See `AUTOMATION_SETUP.md` for the optional private Google Sheet lead connection. The website works without that connection; WhatsApp remains the primary customer channel.

## Digital shop

The public shop is designed for GitHub Pages. Customers can add multiple items to an in-memory collection bag, adjust the list and send a single WhatsApp draft. No bag data is persisted after the page closes. Use shop.html with #products, #repair, #print, #track or #trade. The booking form also appears on the phone repairs page. Update its shared markup in partials/repair.html and run npm run sync before committing.

- Edit shop-data.mjs with verified retail prices in **pence** and available quantities in whole units. Each item can have its own row. Keep a category and art key from the existing examples. Use null for unconfirmed values, 0 stock when sold out. This is a manual list. Update after sales. WhatsApp requests do not reserve inventory. Confirm and hold stock before asking customers to travel.
- For each confirmed non-Samsung repair, add a row to repairPrices with brand, model, issue, preference and price. Copy exact model names from models and option values from partials/repair.html. Unlisted combinations need a human quote. The existing n8n workflow receives preferred_date and the same request in the message. Manually confirm prices, dates and parts availability. Check these fields with a staging webhook before launch.
- Confirm A4 assumptions in shop-logic.mjs with the counter team. Ten or more single-sided pages across copies receive the volume rate, double-sided prices apply per complete pair, odd pages use the normal single rate and lamination applies to each physical sheet. Other sizes and stapling are on request. Keep printing.html in sync.
- Stock checks, print enquiries without uploads and valuations prepare WhatsApp drafts. The customer must send the message. No payment or automatic valuation is taken.
- For local verification use Node 24, npm ci, npm run sync, npm run build and node --test tests/shop.test.mjs.

### Galaxy part and repair enquiries

The shop and repair pages use the same Samsung choices in `partials/repair.html`. Keep the Galaxy family prefix when adding models to `shop-data.mjs`. A search result or a correctly formatted SM- code does not confirm compatibility. The repair form starts with fitting selected. The parts catalogue starts with supply only. Both let the customer switch.

All Samsung requests need staff confirmation. The form sends `request_type`, `model_code`, `network_variant` and `part_type`, plus `screen_type` and `frame_option` for screens. The same description travels in the existing message. Preserve the enquiry reference across retries. Check for duplicate references before recording a new enquiry. A reference alone gives no access to a job.

Run the tests above, then use an isolated copy with external requests disabled to check both pages and both Samsung families. Check the draft, a simulated submission failure and retry, a change from screen to battery and a switch back to iPhone. Keep private staff workflows, credentials and real records outside this repository.

### Optional private service

Leave privateApi empty for phone status enquiries and file-free print quotes. Public GitHub Pages cannot host the service. No staff secrets, customer data or uploaded files belong in this repository.

1. Run private-service/staff.mjs under a dedicated account on a private host using Node 24. Configure SHOP_DB as an absolute SQLite file in a separate owner-only directory (0700) outside the site. Generate a persistent random 32-byte SHOP_KEY as 64 hex characters in a secret manager. Supply the same environment to staff commands and the service. The default browser origin is https://mhconnect.uk. For local QA use SHOP_ORIGIN matching your local static server and a disposable key/database.
2. Start with `node private-service/staff.mjs serve`. Proxy only POST and OPTIONS for /print and /track through HTTPS to 127.0.0.1:8787. Overwrite X-Real-IP with the actual client IP. Set request limits, throttle abuse at the proxy, disable request body logging and disk buffering, exclude the temporary queue from backups and monitor disk usage and uptime. Run the purge command every minute independently of the server. Expired entries are also cleared on startup. Validate deletion in staging including temporary files, proxy and spooler.
3. The listener checks PDF headers, end marker and size only. Treat files as untrusted. Use an isolated scanning and printing station, scan before opening, disable PDF scripting and avoid unsupervised printing. Set up staff access and a queue check routine, verify contact and price, and review privacy, retention and file handling before accepting real documents. PDFs and settings are encrypted in SQLite. After printing, delete exported files and use remove immediately. Queue expiry is within 24 hours while cleanup runs. Separately sent attachments need their own handling.
4. Set privateApi in shop-data.mjs to the tested HTTPS origin without a trailing slash, then verify with synthetic records before deployment. Never put a secret here.

Run the following on the private host in an authorised staff session, prefixing each command with `node private-service/staff.mjs`.

| Command | Staff action |
| --- | --- |
| new | Record the returned id on the internal job. Give the customer the one-time displayed private code securely. Only the code hash and job state are stored. |
| set ID parts | Update using received, parts, repairing, ready or collected. Inactive records expire after 90 days. Collected records expire after one day. |
| revoke ID | Invalidate a lost code. Verify identity in person before issuing a replacement. |
| queue | Check incoming print requests, phone numbers, estimates and expiry times. |
| export REF /absolute/private/path/job.pdf | Create a new file inside the private data directory. Scan and inspect before printing. |
| remove REF | Delete the queue record. Remove the separate export and print spool copies too. |
| purge | Clear expired jobs and tracking records. |
