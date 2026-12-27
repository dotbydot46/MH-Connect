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
- Phone repairs
- Mobile accessories
- Printing, documents and passport photos
- Watches and jewellery care
- Contact and directions
- Warranty and aftercare
- Review support
- Privacy notice

## Visual policy

The public site uses only two approved real photographs: the MH Connect storefront and shop interior. The homepage hero uses a custom in-repo 3D showcase built from SVG and CSS. Service explanation otherwise uses text and the shared 3D-style icon system.

The visual theme follows the shop front: black, gold and navy, with self-hosted Manrope and Fraunces fonts. The shop-premium layout is applied across the public pages.

All public pages share `site.css`; page-specific override stylesheets are not used. GitHub Pages serves the root HTML files on `main` directly. Vite is used for local preview and build checks only.

Shared header, holiday notice, footer, cache-busting asset versions, social tags and FAQ JSON-LD are kept in sync from:

- `partials/header.html`
- `partials/holiday-notice.html`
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

Online Print & Collect (upload, SumUp payment, staff dashboard at `/staff/`) runs on Supabase Edge Functions in `supabase/`. It stays hidden until `print-config.js` is filled in. See `PRINT_COLLECT_SETUP.md` for setup, and run `npm run test:functions` (requires Deno) after changing it.
