# Print & Collect online ordering

Customers upload documents on `printing.html`, see the exact price, pay with SumUp, and collect at the shop. Staff work from `mhconnect.uk/staff/`.

The online section stays hidden until `print-config.js` has a Supabase URL, so the live site is unchanged until every step below is done.

## How it works

1. The customer chooses PDF, JPG or PNG files, colour, sides and copies, and enters name, mobile and email.
2. `print-order/create` creates an `MHC-YYYYMMDD-XXXXXX` order and returns private upload links. Files go straight to the private `print-uploads` bucket.
3. `print-order/quote` checks each file's real type, counts PDF pages on the server, prices the job with `print-pricing.js`, and opens a SumUp Hosted Checkout in GBP.
4. The customer pays on SumUp's page (card, Apple Pay, Google Pay) and returns to `print-order.html`.
5. SumUp calls `sumup-webhook`. The function asks SumUp's API for the checkout and marks the order **paid** only when the status is `PAID` and the amount and reference match. The status page runs the same check, so a missed webhook still updates the order.
6. A paid order sends `print_order_paid` to n8n, which emails the shop and the customer.
7. Staff open the files, press **Start printing**, then **Mark ready**. Marking ready sends `print_order_ready`, and n8n emails the customer.
8. Staff press **Collected** at the counter after checking the reference.
9. An hourly job expires unpaid orders after 24 hours and deletes files 2 days after collection or cancellation, or 14 days after the order at the latest. It also resends any notification that failed.

Order statuses: `uploading → awaiting_payment → paid → printing → ready → collected`, plus `cancelled` and `expired`.

Prices come from `print-pricing.js`, which must match the price list on `printing.html`. The server copy in `supabase/functions/_shared/print-pricing.js` must stay identical; `npm run check` fails if they differ. Online orders are A4 only.

| Print | Single-sided | 10+ printed pages | Double-sided sheet |
| --- | --- | --- | --- |
| Black and white | £0.50 | £0.40 each | £0.80 |
| Colour | £1.00 | £0.80 each | £1.50 |

For double-sided jobs, an odd last page of a file is charged at the single-sided rate.

## One-time setup

You need: a Supabase account, SumUp online payments on the MH Connect Ltd SumUp account, and the existing n8n Cloud account.

### 1. SumUp

1. In the SumUp dashboard, confirm **online payments** are enabled for the account. If not, ask SumUp support to enable them.
2. Note the **merchant code** (Profile → Merchant code, starts with `M`).
3. Open the developer settings and create an **API key**. Keep it secret.
4. For testing, create a **sandbox merchant account** in the developer settings and use its API key and merchant code first.
5. Optional: upload the MH Connect logo under Branding so it shows on the payment page.

### 2. Supabase project

1. Create a project named `mh-connect`, region **London (eu-west-2)**.
2. Authentication → Sign In / Providers → Email: turn **off** "Allow new users to sign up". Staff accounts are added by hand.
3. From this repository on a computer with Node.js:

```sh
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npx supabase functions deploy
```

`db push` creates the `print_orders` and `print_staff` tables and the private `print-uploads` bucket. `functions deploy` deploys `print-order`, `print-staff`, `sumup-webhook` and `print-maintenance` with the settings in `supabase/config.toml`.

4. Set the secrets. Generate two long random values for the notify and cron secrets, for example with `openssl rand -hex 24`:

```sh
npx supabase secrets set \
  SUMUP_API_KEY=sup_sk_... \
  SUMUP_MERCHANT_CODE=M... \
  PRINT_NOTIFY_WEBHOOK_URL=https://mhconnect.app.n8n.cloud/webhook/print-orders \
  PRINT_NOTIFY_SECRET=<random-1> \
  PRINT_CRON_SECRET=<random-2>
```

Optional settings with their defaults: `PRINT_SITE_URL=https://mhconnect.uk`, `PRINT_ALLOWED_ORIGINS=https://mhconnect.uk,https://www.mhconnect.uk`, `PRINT_FILE_RETENTION_DAYS=14`, `PRINT_FINISHED_FILE_GRACE_HOURS=48`, `PRINT_UNPAID_EXPIRY_HOURS=24`, `PRINT_MAX_NEW_ORDERS_PER_10_MIN=40`. If you change the retention values, update the terms on `printing.html` and the privacy notice too.

### 3. Staff accounts

1. Authentication → Users → **Add user**, with an email and a strong password, and tick auto-confirm.
2. SQL Editor, once per staff member:

```sql
insert into public.print_staff (user_id)
select id from auth.users where email = 'info@mhconnect.uk';
```

Remove access with `delete from public.print_staff where user_id = (select id from auth.users where email = '...');`.

### 4. Hourly clean-up

Integrations → enable **Cron** and **pg_net**. Then in the SQL Editor:

```sql
select vault.create_secret('<random-2>', 'print_cron_secret');

select cron.schedule(
  'print-maintenance-hourly',
  '15 * * * *',
  $$
  select net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/print-maintenance',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'print_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

### 5. n8n emails

Import `n8n/print-orders-workflow.json` (Workflows → Import from File). Then:

1. In **Print order event**, create a **Header Auth** credential with name `X-MHC-Notify-Secret` and value `PRINT_NOTIFY_SECRET`.
2. In each of the three email nodes, choose the SMTP credential for `info@mhconnect.uk`. For Gmail or Google Workspace, use an app password. If your provider needs a different sender address, change **From** too.
3. Activate the workflow. Its production URL, `https://mhconnect.app.n8n.cloud/webhook/print-orders`, is `PRINT_NOTIFY_WEBHOOK_URL`.

To build it by hand instead:

1. **Webhook** node: method `POST`, path `print-orders`, Header Auth on `X-MHC-Notify-Secret`, respond **When last node finishes**.
2. **Switch** on `{{ $json.body.event }}`:
   - `print_order_paid`: one email to `info@mhconnect.uk` (subject `New paid print order {{ $json.body.reference }}`) with the customer, job and `staffUrl`. A second email to `{{ $json.body.customer.email }}` confirms the payment.
   - `print_order_ready`: an email to `{{ $json.body.customer.email }}` saying the order is ready, with the shop address and opening hours from `{{ $json.body.shop }}`.
   - Send these as plain-text emails. Names, notes and file names come from customers and must not be rendered as HTML.
3. Activate the workflow.

The payload looks like this:

```json
{
  "event": "print_order_paid",
  "reference": "MHC-20261228-AB12CD",
  "status": "paid",
  "customer": { "name": "…", "email": "…", "phone": "…" },
  "order": {
    "colour": "Black and white",
    "sides": "Single-sided",
    "copies": 2,
    "pages": 5,
    "printedSides": 10,
    "amount": "£4.00",
    "amountPence": 400,
    "collectionPreference": "Later today",
    "notes": "…",
    "files": [{ "name": "form.pdf", "pages": 4 }]
  },
  "shop": { "name": "MH Connect", "address": "…", "phone": "07337 323727", "hours": "…" },
  "staffUrl": "https://mhconnect.uk/staff/"
}
```

If n8n is down or returns an error, the order is still saved. The staff page shows a warning, and the hourly job retries.

### 6. Switch the website on

Edit `print-config.js` with the project URL and the **publishable** key from Project Settings → API Keys:

```js
supabaseUrl: "https://<your-project-ref>.supabase.co",
supabasePublishableKey: "sb_publishable_...",
```

Never put the service role key, the SumUp key or any other secret in the website. Commit, then run `npm run check` and push. GitHub Pages publishes the change.

### 7. Test before taking real money

With the **sandbox** SumUp key:

1. Place an order with a 2-page PDF and pay with a SumUp test card.
2. Confirm the status page changes to **Paid**, the shop email arrives, and the order appears at `/staff/`.
3. Open the file, mark it ready, and confirm the customer email arrives.
4. Mark it collected.
5. Place a second order without paying, and confirm it shows under **Awaiting payment**.

Then replace `SUMUP_API_KEY` and `SUMUP_MERCHANT_CODE` with the live values (`npx supabase secrets set ...`) and run one real low-value order.

## Daily staff routine

- Keep `mhconnect.uk/staff/` open on the shop computer. It refreshes every 30 seconds and shows new paid orders at the top.
- Check every file before printing. If it cannot be printed as ordered, contact the customer, cancel the order with a reason, and refund it in the SumUp dashboard using the transaction code shown on the order.
- Mark the order ready as soon as it is printed; the customer is emailed automatically.
- At collection, match the reference and name, then press **Collected**.

## Local demo and tests

Requires [Deno](https://deno.com/).

```sh
npm run test:functions   # pricing, file checks, payments, staff workflow, clean-up
npm run print:dev        # http://localhost:54329/printing.html#print-order
```

The demo runs the real function code with an in-memory database and a fake SumUp page labelled "Local test – no real payment". Staff sign in at `http://localhost:54329/staff/` with any email and password.
