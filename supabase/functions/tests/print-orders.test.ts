import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import { createMemoryDeps } from "../_shared/memory-deps.ts";
import {
  handleMaintenance,
  handlePrintOrder,
  handlePrintStaff,
  handleSumUpWebhook,
  type PrintDeps
} from "../_shared/print-orders.ts";
import { createSumUpClient } from "../_shared/sumup.ts";

const BASE = "http://localhost:54329/functions/v1";

async function pdfWithPages(count: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < count; i++) doc.addPage([595, 842]);
  return await doc.save();
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://mhconnect.uk", ...headers },
    body: JSON.stringify(body)
  });
}

function orderInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Amina Khan",
    email: "amina@example.com",
    phone: "07123 456789",
    collection: "Later today",
    notes: "Staple please",
    colour: "bw",
    sides: "single",
    copies: 2,
    termsAccepted: true,
    website: "",
    files: [
      { name: "Application form.pdf", size: 1000, type: "application/pdf" },
      { name: "photo.png", size: PNG.byteLength, type: "image/png" }
    ],
    ...overrides
  };
}

async function createAndUpload(env: ReturnType<typeof createMemoryDeps>, pdfPages = 3, input = orderInput()) {
  const response = await handlePrintOrder(post("/print-order/create", input), env.deps);
  assertEquals(response.status, 200);
  const created = await response.json();
  const order = [...env.orders.values()].find((row) => row.reference === created.reference)!;
  env.blobs.set(order.files[0].path, await pdfWithPages(pdfPages));
  if (order.files[1]) env.blobs.set(order.files[1].path, PNG);
  return created as { reference: string; token: string; uploads: { index: number; url: string }[] };
}

async function quote(deps: PrintDeps, reference: string, token: string) {
  const response = await handlePrintOrder(post("/print-order/quote", { reference, token }), deps);
  return { status: response.status, body: await response.json() };
}

Deno.test("create validates input, stores the order and returns upload URLs", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env);
  assertMatch(created.reference, /^MHC-\d{8}-[A-Z0-9]{6}$/);
  assertEquals(created.uploads.length, 2);
  const row = [...env.orders.values()][0];
  assertEquals(row.status, "uploading");
  assert(row.access_token_hash !== created.token, "token must be stored hashed");
  assertMatch(row.files[0].path, /^[0-9a-f-]+\/1-application-form\.pdf$/);

  const bad = await handlePrintOrder(post("/print-order/create", orderInput({ termsAccepted: false })), env.deps);
  assertEquals(bad.status, 400);
  const wrongType = await handlePrintOrder(
    post("/print-order/create", orderInput({ files: [{ name: "cv.docx", size: 100, type: "application/msword" }] })),
    env.deps
  );
  assertEquals(wrongType.status, 400);
  const honeypot = await handlePrintOrder(post("/print-order/create", orderInput({ website: "spam" })), env.deps);
  assertEquals(honeypot.status, 400);
});

Deno.test("quote counts real pages on the server and starts a SumUp checkout", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env, 4);
  const { status, body } = await quote(env.deps, created.reference, created.token);
  assertEquals(status, 200);
  // (4 PDF pages + 1 image) x 2 copies = 10 B/W sides at the 10+ rate of 40p.
  assertEquals(body.quote.pages, 5);
  assertEquals(body.quote.printedSides, 10);
  assertEquals(body.quote.totalPence, 400);
  assertEquals(body.status, "awaiting_payment");
  assertMatch(body.payUrl, /\/dev\/sumup\/pay\//);
  const checkout = [...env.checkouts.values()][0];
  assertEquals(checkout.amount, 4);
  assertEquals(checkout.currency, "GBP");
  assertEquals(checkout.checkout_reference, `${created.reference}-1`);
  assert(checkout.redirect_url.includes(`token=${encodeURIComponent(created.token)}`));

  const again = await quote(env.deps, created.reference, created.token);
  assertEquals(again.body.payUrl, body.payUrl, "a fresh checkout is reused");
  assertEquals(env.checkouts.size, 1);
});

Deno.test("quote rejects a file whose content is not what it claims and deletes the upload", async () => {
  let clock = new Date("2026-12-28T10:00:00Z");
  const env = createMemoryDeps({ now: () => clock });
  const created = await createAndUpload(env);
  const row = [...env.orders.values()][0];
  env.blobs.set(row.files[0].path, new TextEncoder().encode("<html>not a pdf</html>"));
  const { status, body } = await quote(env.deps, created.reference, created.token);
  assertEquals(status, 422);
  assertMatch(body.error, /not a PDF, JPG or PNG/);
  assertEquals(env.orders.get(row.id)!.status, "cancelled");
  assertEquals(env.blobs.size, 0);

  // The signed upload URL is still valid, so a re-upload must still be swept later.
  assertEquals(env.orders.get(row.id)!.files_deleted_at, null);
  env.blobs.set(row.files[0].path, PNG);
  clock = new Date("2026-12-30T11:00:00Z");
  await handleMaintenance(
    new Request(`${BASE}/print-maintenance`, { method: "POST", headers: { "x-cron-secret": "dev-cron-secret" } }),
    env.deps
  );
  assertEquals(env.blobs.size, 0);
  assert(env.orders.get(row.id)!.files_deleted_at);
});

Deno.test("wrong token cannot read or quote an order", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env);
  const wrong = await quote(env.deps, created.reference, "x".repeat(32));
  assertEquals(wrong.status, 404);
  const status = await handlePrintOrder(
    new Request(`${BASE}/print-order/status?ref=${created.reference}&token=${"y".repeat(32)}`),
    env.deps
  );
  assertEquals(status.status, 404);
});

Deno.test("webhook marks the order paid only after SumUp confirms the matching amount, once", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env);
  await quote(env.deps, created.reference, created.token);
  const checkoutId = [...env.checkouts.keys()][0];
  const webhook = () =>
    handleSumUpWebhook(
      new Request(`${BASE}/sumup-webhook`, {
        method: "POST",
        body: JSON.stringify({ event_type: "CHECKOUT_STATUS_CHANGED", id: checkoutId })
      }),
      env.deps
    );

  assertEquals((await webhook()).status, 204);
  assertEquals([...env.orders.values()][0].status, "awaiting_payment", "pending checkout is not paid");

  env.payCheckout(checkoutId, { amount: 0.01 });
  await webhook();
  assertEquals([...env.orders.values()][0].status, "awaiting_payment", "amount mismatch is not paid");

  env.payCheckout(checkoutId, { amount: 4 });
  await webhook();
  await webhook();
  const row = [...env.orders.values()][0];
  assertEquals(row.status, "paid");
  assert(row.sumup_transaction_code);
  assertEquals(env.events.filter((item) => item.event === "print_order_paid").length, 1);
  assertEquals((env.events[0].payload.customer as { email: string }).email, "amina@example.com");
});

Deno.test("status endpoint reconciles a payment even if the webhook never arrives", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env);
  await quote(env.deps, created.reference, created.token);
  env.payCheckout([...env.checkouts.keys()][0]);
  const response = await handlePrintOrder(
    new Request(`${BASE}/print-order/status?ref=${created.reference}&token=${encodeURIComponent(created.token)}`),
    env.deps
  );
  const body = await response.json();
  assertEquals(body.status, "paid");
  assertEquals(body.canPay, false);
  assertEquals(body.customerName, "Amina");
  assertEquals(body.customer, undefined, "contact details are not exposed to the status page");
});

Deno.test("pay creates a new checkout once the previous session is stale", async () => {
  let clock = new Date("2026-12-28T10:00:00Z");
  const env = createMemoryDeps({ now: () => clock });
  const created = await createAndUpload(env);
  await quote(env.deps, created.reference, created.token);
  clock = new Date("2026-12-28T10:40:00Z");
  const response = await handlePrintOrder(post("/print-order/pay", created), env.deps);
  const body = await response.json();
  assertEquals(env.checkouts.size, 2);
  assertEquals([...env.checkouts.values()][1].checkout_reference, `${created.reference}-2`);
  assertMatch(body.payUrl, /\/dev\/sumup\/pay\//);

  env.payCheckout([...env.checkouts.keys()][0]);
  const paid = await (await handlePrintOrder(post("/print-order/pay", created), env.deps)).json();
  assertEquals(paid.status, "paid", "a late payment on the older checkout still counts");
  assertEquals(paid.payUrl, null);
});

Deno.test("staff can list, open files and move orders through the workflow", async () => {
  const env = createMemoryDeps();
  const created = await createAndUpload(env);
  await quote(env.deps, created.reference, created.token);
  env.payCheckout([...env.checkouts.keys()][0]);
  await handleSumUpWebhook(
    new Request(`${BASE}/sumup-webhook`, {
      method: "POST",
      body: JSON.stringify({ event_type: "CHECKOUT_STATUS_CHANGED", id: [...env.checkouts.keys()][0] })
    }),
    env.deps
  );
  const auth = { Authorization: "Bearer dev-staff-token" };

  const denied = await handlePrintStaff(new Request(`${BASE}/print-staff/orders`), env.deps);
  assertEquals(denied.status, 401);

  const list = await (await handlePrintStaff(new Request(`${BASE}/print-staff/orders?scope=active`, { headers: auth }), env.deps)).json();
  assertEquals(list.orders.length, 1);
  assertEquals(list.orders[0].customer.phone, "07123 456789");

  const file = await (await handlePrintStaff(post("/print-staff/file-url", { reference: created.reference, index: 0 }, auth), env.deps)).json();
  assertMatch(file.url, /download/);

  const skip = await handlePrintStaff(post("/print-staff/status", { reference: created.reference, status: "collected" }, auth), env.deps);
  assertEquals(skip.status, 409, "cannot jump from paid to collected");

  const ready = await (await handlePrintStaff(post("/print-staff/status", { reference: created.reference, status: "ready" }, auth), env.deps)).json();
  assertEquals(ready.order.status, "ready");
  assertEquals(ready.order.customerNotifiedReady, true);
  assertEquals(env.events.filter((item) => item.event === "print_order_ready").length, 1);

  const noReason = await handlePrintStaff(post("/print-staff/status", { reference: created.reference, status: "cancelled" }, auth), env.deps);
  assertEquals(noReason.status, 400);

  const collected = await (await handlePrintStaff(post("/print-staff/status", { reference: created.reference, status: "collected" }, auth), env.deps)).json();
  assertEquals(collected.order.status, "collected");
});

Deno.test("maintenance expires unpaid orders, deletes old files and retries notifications", async () => {
  let clock = new Date("2026-12-28T10:00:00Z");
  const env = createMemoryDeps({ now: () => clock });
  const unpaid = await createAndUpload(env);
  await quote(env.deps, unpaid.reference, unpaid.token);

  const paid = await createAndUpload(env);
  await quote(env.deps, paid.reference, paid.token);
  env.state.notifierUp = false;
  const paidCheckout = [...env.checkouts.values()].find((item) => item.checkout_reference.startsWith(paid.reference))!;
  env.payCheckout(paidCheckout.id);
  await handleSumUpWebhook(
    new Request(`${BASE}/sumup-webhook`, { method: "POST", body: JSON.stringify({ event_type: "CHECKOUT_STATUS_CHANGED", id: paidCheckout.id }) }),
    env.deps
  );
  assertEquals(env.events.length, 0);
  env.state.notifierUp = true;

  const unauthorised = await handleMaintenance(new Request(`${BASE}/print-maintenance`, { method: "POST" }), env.deps);
  assertEquals(unauthorised.status, 401);

  clock = new Date("2026-12-29T11:00:00Z");
  const run = () =>
    handleMaintenance(new Request(`${BASE}/print-maintenance`, { method: "POST", headers: { "x-cron-secret": "dev-cron-secret" } }), env.deps);
  const first = await (await run()).json();
  assertEquals(first.expired, 1);
  assertEquals(first.notificationsSent, 1);
  const rows = [...env.orders.values()];
  const expiredRow = rows.find((row) => row.reference === unpaid.reference)!;
  assertEquals(expiredRow.status, "expired");
  assert(expiredRow.files_deleted_at);
  assertEquals(rows.find((row) => row.reference === paid.reference)!.status, "paid");

  clock = new Date("2027-01-12T11:00:00Z");
  await run();
  const paidRow = [...env.orders.values()].find((row) => row.reference === paid.reference)!;
  assert(paidRow.files_deleted_at, "files are deleted after the retention period even if not collected");
  assertEquals(env.blobs.size, 0);
});

Deno.test("SumUp client sends a GBP hosted checkout request", async () => {
  let captured: { url: string; init: RequestInit } | null = null;
  const client = createSumUpClient({
    apiKey: "sup_sk_test",
    merchantCode: "MC123",
    fetchImpl: (async (url: string, init: RequestInit) => {
      captured = { url, init };
      return new Response(JSON.stringify({ id: "c1", status: "PENDING", hosted_checkout_url: "https://checkout.sumup.com/pay/c1" }), { status: 201 });
    }) as typeof fetch
  });
  const checkout = await client.createCheckout({
    checkoutReference: "MHC-20261228-ABCDEF-1",
    amountPence: 1250,
    description: "test",
    redirectUrl: "https://mhconnect.uk/print-order.html",
    returnUrl: "https://x.supabase.co/functions/v1/sumup-webhook"
  });
  assertEquals(checkout.id, "c1");
  const sent = JSON.parse(String(captured!.init.body));
  assertEquals(captured!.url, "https://api.sumup.com/v0.1/checkouts");
  assertEquals(sent.amount, 12.5);
  assertEquals(sent.currency, "GBP");
  assertEquals(sent.merchant_code, "MC123");
  assertEquals(sent.hosted_checkout, { enabled: true });
  assertEquals((captured!.init.headers as Record<string, string>).Authorization, "Bearer sup_sk_test");
});
