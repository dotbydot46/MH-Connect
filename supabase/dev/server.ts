// Local end-to-end demo of Print & Collect: the real Edge Function handlers run
// against an in-memory store and a fake SumUp page. No real payments, no Supabase.
//   npm run print:dev   then open http://localhost:54329/printing.html#print-order
import { serveDir } from "jsr:@std/http@1/file-server";
import { fromFileUrl } from "jsr:@std/path@1";
import { createMemoryDeps } from "../functions/_shared/memory-deps.ts";
import {
  handleMaintenance,
  handlePrintOrder,
  handlePrintStaff,
  handleSumUpWebhook
} from "../functions/_shared/print-orders.ts";

const port = Number(Deno.env.get("PORT") ?? 54329);
const baseUrl = `http://localhost:${port}`;
const siteRoot = fromFileUrl(new URL("../../", import.meta.url));
const env = createMemoryDeps({ baseUrl });

const devConfig = `export const PRINT_ORDER_CONFIG = Object.freeze({
  supabaseUrl: ${JSON.stringify(baseUrl)},
  supabasePublishableKey: "",
  staffDevToken: "dev-staff-token"
});
export function printFunctionsUrl() { return ${JSON.stringify(`${baseUrl}/functions/v1`)}; }
export const PRINT_ORDERING_ENABLED = true;
`;

const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function indexOf(haystack: Uint8Array, needle: Uint8Array, from = 0): number {
  outer: for (let i = from; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

// Supabase's storage client sends the file as an unnamed multipart field, which
// Request.formData() drops, so the file part is read from the raw body.
function multipartFileBytes(contentType: string, body: Uint8Array): Uint8Array | null {
  const boundary = contentType.match(/boundary=("?)([^";]+)\1/)?.[2];
  if (!boundary) return null;
  const encoder = new TextEncoder();
  const delimiter = encoder.encode(`--${boundary}`);
  const headerEnd = encoder.encode("\r\n\r\n");
  let start = indexOf(body, delimiter);
  while (start !== -1) {
    const next = indexOf(body, delimiter, start + delimiter.length);
    if (next === -1) break;
    const part = body.subarray(start + delimiter.length, next);
    const split = indexOf(part, headerEnd);
    if (split !== -1 && new TextDecoder().decode(part.subarray(0, split)).includes("filename=")) {
      return part.slice(split + headerEnd.length, part.length - 2);
    }
    start = next;
  }
  return null;
}

function fakeSumUpPage(id: string): Response {
  const checkout = env.checkouts.get(id);
  if (!checkout) return new Response("Checkout not found", { status: 404 });
  const amount = `£${checkout.amount.toFixed(2)}`;
  return new Response(
    `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Test checkout</title>
<style>body{font-family:system-ui,sans-serif;background:#f4f5f7;margin:0;display:grid;place-items:center;min-height:100vh}
main{background:#fff;padding:32px;border-radius:16px;box-shadow:0 10px 40px #0002;width:min(420px,92vw)}
.badge{display:inline-block;background:#fff3cd;color:#7a4b00;padding:4px 10px;border-radius:99px;font-size:13px;font-weight:700}
h1{font-size:22px;margin:14px 0 4px}.amount{font-size:40px;font-weight:800;margin:8px 0 20px}
button{width:100%;padding:14px;border:0;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;margin-top:10px}
.pay{background:#111;color:#fff}.decline{background:#eee}</style></head>
<body><main><span class="badge">Local test – no real payment</span>
<h1>MH Connect</h1><p>${escapeHtml(checkout.checkout_reference)}</p><p class="amount">${amount}</p>
<form method="post"><button class="pay" name="result" value="paid">Pay ${amount} (test card)</button>
<button class="decline" name="result" value="declined">Decline</button></form></main></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function handleFakeSumUpResult(id: string, req: Request): Promise<Response> {
  const checkout = env.checkouts.get(id);
  if (!checkout) return new Response("Checkout not found", { status: 404 });
  const form = await req.formData();
  if (form.get("result") === "paid") {
    env.payCheckout(id);
    setTimeout(() => {
      handleSumUpWebhook(
        new Request(`${baseUrl}/functions/v1/sumup-webhook`, {
          method: "POST",
          body: JSON.stringify({ event_type: "CHECKOUT_STATUS_CHANGED", id })
        }),
        env.deps
      );
    }, 1500);
  } else {
    checkout.status = "FAILED";
  }
  return Response.redirect(checkout.redirect_url, 303);
}

Deno.serve({ port }, async (req) => {
  const url = new URL(req.url);
  const path = url.pathname;

  if (path.startsWith("/functions/v1/print-order")) return handlePrintOrder(req, env.deps);
  if (path.startsWith("/functions/v1/print-staff")) return handlePrintStaff(req, env.deps);
  if (path.startsWith("/functions/v1/sumup-webhook")) return handleSumUpWebhook(req, env.deps);
  if (path.startsWith("/functions/v1/print-maintenance")) return handleMaintenance(req, env.deps);

  const upload = path.match(/^\/dev\/storage\/upload\/(.+)$/);
  if (upload) {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "PUT", "Access-Control-Allow-Headers": "*" }
      });
    }
    const bytes = multipartFileBytes(req.headers.get("content-type") ?? "", new Uint8Array(await req.arrayBuffer()));
    if (!bytes) return new Response("No file", { status: 400 });
    env.blobs.set(decodeURIComponent(upload[1]), bytes);
    return Response.json({ Key: upload[1] }, { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  const download = path.match(/^\/dev\/storage\/download\/(.+)$/);
  if (download) {
    const key = decodeURIComponent(download[1]);
    const bytes = env.blobs.get(key);
    if (!bytes) return new Response("Not found", { status: 404 });
    const type = key.endsWith(".pdf") ? "application/pdf" : key.endsWith(".png") ? "image/png" : "image/jpeg";
    return new Response(bytes as BodyInit, { headers: { "Content-Type": type, "Content-Disposition": "inline" } });
  }

  const pay = path.match(/^\/dev\/sumup\/pay\/([\w-]+)$/);
  if (pay) return req.method === "POST" ? handleFakeSumUpResult(pay[1], req) : fakeSumUpPage(pay[1]);

  if (path === "/dev/notifications") return Response.json(env.events);

  if (path === "/print-config.js") {
    return new Response(devConfig, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } });
  }

  return serveDir(req, { fsRoot: siteRoot, quiet: true });
});

console.log(`Print & Collect demo running at ${baseUrl}/printing.html#print-order (staff: ${baseUrl}/staff/)`);
