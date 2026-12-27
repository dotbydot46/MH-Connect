import {
  COLOUR_LABELS,
  formatPence,
  PRINT_FILE_TYPES,
  PRINT_LIMITS,
  quotePrintJob,
  SIDES_LABELS
} from "./print-pricing.js";
import { countPrintablePages, sniffFileType } from "./print-files.ts";
import { bearerToken, corsHeaders, HttpError, json, readJson, routeName } from "./http.ts";
import { paidTransactionCode, type SumUpCheckout, type SumUpClient } from "./sumup.ts";
import type { Notifier } from "./notify.ts";

export const ORDER_STATUSES = [
  "uploading",
  "awaiting_payment",
  "paid",
  "printing",
  "ready",
  "collected",
  "cancelled",
  "expired"
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const COLLECTION_OPTIONS = [
  "As soon as it is ready",
  "Later today",
  "Tomorrow",
  "Another day (see notes)"
];

export interface PrintFile {
  path: string;
  name: string;
  size: number;
  type: string;
  pages?: number;
}

export interface OrderRow {
  id: string;
  reference: string;
  access_token_hash: string;
  status: OrderStatus;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  collection_preference: string;
  notes: string;
  colour: "bw" | "colour";
  sides: "single" | "double";
  copies: number;
  files: PrintFile[];
  page_count: number | null;
  printed_sides: number | null;
  amount_pence: number | null;
  price_lines: unknown;
  sumup_checkout_id: string | null;
  sumup_checkout_url: string | null;
  sumup_checkout_created_at: string | null;
  sumup_checkout_ids: string[];
  sumup_transaction_code: string | null;
  paid_at: string | null;
  printing_at: string | null;
  ready_at: string | null;
  collected_at: string | null;
  cancelled_at: string | null;
  expired_at: string | null;
  files_deleted_at: string | null;
  notified_paid_at: string | null;
  notified_ready_at: string | null;
  staff_note: string;
  created_at: string;
  updated_at: string;
}

export type NewOrder = Pick<
  OrderRow,
  | "id"
  | "reference"
  | "access_token_hash"
  | "status"
  | "customer_name"
  | "customer_email"
  | "customer_phone"
  | "collection_preference"
  | "notes"
  | "colour"
  | "sides"
  | "copies"
  | "files"
>;

export class DuplicateReferenceError extends Error {}

export interface OrderListFilter {
  statuses?: OrderStatus[];
  createdBefore?: string;
  withFiles?: boolean;
  limit?: number;
}

export interface OrderStore {
  insert(order: NewOrder): Promise<OrderRow>;
  getByReference(reference: string): Promise<OrderRow | null>;
  getByCheckoutId(checkoutId: string): Promise<OrderRow | null>;
  /** Applies the patch only while the order is in one of `expectStatuses` (when given). */
  update(id: string, patch: Partial<OrderRow>, expectStatuses?: OrderStatus[]): Promise<OrderRow | null>;
  list(filter: OrderListFilter): Promise<OrderRow[]>;
  countCreatedSince(iso: string): Promise<number>;
}

export interface FileStore {
  createUploadUrl(path: string): Promise<string>;
  download(path: string): Promise<Uint8Array | null>;
  remove(paths: string[]): Promise<void>;
  createDownloadUrl(path: string, expiresInSeconds: number, downloadName: string): Promise<string>;
}

export interface StaffAuth {
  getStaff(token: string): Promise<{ id: string; email: string } | null>;
  isCronSecret(secret: string): Promise<boolean>;
}

export interface PrintConfig {
  siteUrl: string;
  webhookUrl: string;
  allowedOrigins: string[];
  retentionDays: number;
  finishedFileGraceHours: number;
  unpaidExpiryHours: number;
  maxNewOrdersPer10Min: number;
}

export interface PrintDeps {
  store: OrderStore;
  files: FileStore;
  sumup: SumUpClient;
  notifier: Notifier;
  auth: StaffAuth;
  config: PrintConfig;
  now: () => Date;
}

const CHECKOUT_REUSE_MS = 25 * 60 * 1000;
const MAX_CHECKOUT_ATTEMPTS = 6;
const HOUR_MS = 60 * 60 * 1000;
// Supabase signed upload URLs stay valid for 2 hours. Until they expire a file can be
// uploaded again, so an order is not marked clean before then and the hourly job sweeps it again.
const UPLOAD_URL_LIFETIME_MS = 3 * HOUR_MS;

const STATUS_LABELS: Record<OrderStatus, string> = {
  uploading: "Waiting for your files",
  awaiting_payment: "Waiting for payment",
  paid: "Paid – in the print queue",
  printing: "Printing now",
  ready: "Ready to collect",
  collected: "Collected",
  cancelled: "Cancelled",
  expired: "Expired – not paid"
};

const STAFF_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ["printing", "ready", "cancelled"],
  printing: ["paid", "ready", "cancelled"],
  ready: ["printing", "collected", "cancelled"],
  collected: ["ready"]
};

// ---------- helpers ----------

function iso(date: Date): string {
  return date.toISOString();
}

function randomString(length: number, alphabet: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((value) => alphabet[value % alphabet.length]).join("");
}

export function makeReference(now: Date): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now).replaceAll("-", "");
  return `MHC-${day}-${randomString(6, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789")}`;
}

function makeAccessToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function safeFileName(name: string, type: string): string {
  const extension = type === "application/pdf" ? ".pdf" : type === "image/png" ? ".png" : ".jpg";
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .toLowerCase();
  return `${base || "document"}${extension}`;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max + 1) : "";
}

function statusUrl(config: PrintConfig, reference: string, token: string): string {
  return `${config.siteUrl}/print-order.html?ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`;
}

function quoteSummary(order: OrderRow) {
  return {
    pages: order.page_count,
    printedSides: order.printed_sides,
    copies: order.copies,
    colour: order.colour,
    colourLabel: COLOUR_LABELS[order.colour],
    sides: order.sides,
    sidesLabel: SIDES_LABELS[order.sides],
    lines: order.price_lines ?? [],
    totalPence: order.amount_pence,
    total: order.amount_pence ? formatPence(order.amount_pence) : null,
    files: order.files.map((file) => ({ name: file.name, pages: file.pages ?? null }))
  };
}

export function publicView(order: OrderRow) {
  return {
    reference: order.reference,
    status: order.status,
    statusLabel: STATUS_LABELS[order.status],
    customerName: order.customer_name.split(/\s+/)[0],
    collectionPreference: order.collection_preference,
    quote: quoteSummary(order),
    createdAt: order.created_at,
    paidAt: order.paid_at,
    readyAt: order.ready_at,
    collectedAt: order.collected_at,
    canPay: order.status === "awaiting_payment"
  };
}

export function staffView(order: OrderRow) {
  return {
    reference: order.reference,
    status: order.status,
    statusLabel: STATUS_LABELS[order.status],
    customer: { name: order.customer_name, email: order.customer_email, phone: order.customer_phone },
    collectionPreference: order.collection_preference,
    notes: order.notes,
    staffNote: order.staff_note,
    quote: quoteSummary(order),
    filesAvailable: !order.files_deleted_at,
    sumupTransactionCode: order.sumup_transaction_code,
    createdAt: order.created_at,
    paidAt: order.paid_at,
    printingAt: order.printing_at,
    readyAt: order.ready_at,
    collectedAt: order.collected_at,
    cancelledAt: order.cancelled_at,
    customerNotifiedReady: Boolean(order.notified_ready_at),
    staffNotifiedPaid: Boolean(order.notified_paid_at)
  };
}

function notificationPayload(order: OrderRow, config: PrintConfig) {
  return {
    reference: order.reference,
    status: order.status,
    customer: { name: order.customer_name, email: order.customer_email, phone: order.customer_phone },
    order: {
      colour: COLOUR_LABELS[order.colour],
      sides: SIDES_LABELS[order.sides],
      copies: order.copies,
      pages: order.page_count,
      printedSides: order.printed_sides,
      amount: order.amount_pence ? formatPence(order.amount_pence) : null,
      amountPence: order.amount_pence,
      collectionPreference: order.collection_preference,
      notes: order.notes,
      files: order.files.map((file) => ({ name: file.name, pages: file.pages ?? null }))
    },
    shop: {
      name: "MH Connect",
      address: "59 Lower Addiscombe Road, Croydon CR0 6PQ",
      phone: "07337 323727",
      hours: "Mon–Sat 9:00 AM – 7:30 PM, Sunday closed"
    },
    staffUrl: `${config.siteUrl}/staff/`
  };
}

async function loadOrderForCustomer(deps: PrintDeps, reference: unknown, token: unknown): Promise<OrderRow> {
  const ref = typeof reference === "string" ? reference.trim().toUpperCase() : "";
  const tok = typeof token === "string" ? token.trim() : "";
  if (!/^MHC-\d{8}-[A-Z0-9]{6}$/.test(ref) || tok.length < 20) throw new HttpError(404, "Order not found.");
  const order = await deps.store.getByReference(ref);
  if (!order || order.access_token_hash !== (await hashToken(tok))) throw new HttpError(404, "Order not found.");
  return order;
}

async function deleteOrderFiles(deps: PrintDeps, order: OrderRow): Promise<OrderRow> {
  if (order.files_deleted_at) return order;
  const paths = order.files.map((file) => file.path);
  if (paths.length) await deps.files.remove(paths);
  if (deps.now().getTime() - Date.parse(order.created_at) < UPLOAD_URL_LIFETIME_MS) return order;
  return (await deps.store.update(order.id, { files_deleted_at: iso(deps.now()) })) ?? order;
}

async function notifyPaid(deps: PrintDeps, order: OrderRow): Promise<OrderRow> {
  if (order.notified_paid_at) return order;
  const sent = await deps.notifier.send("print_order_paid", notificationPayload(order, deps.config));
  if (!sent) return order;
  return (await deps.store.update(order.id, { notified_paid_at: iso(deps.now()) })) ?? order;
}

async function notifyReady(deps: PrintDeps, order: OrderRow): Promise<OrderRow> {
  if (order.notified_ready_at) return order;
  const sent = await deps.notifier.send("print_order_ready", notificationPayload(order, deps.config));
  if (!sent) return order;
  return (await deps.store.update(order.id, { notified_ready_at: iso(deps.now()) })) ?? order;
}

function checkoutMatchesOrder(checkout: SumUpCheckout, order: OrderRow): boolean {
  return (
    checkout.status === "PAID" &&
    checkout.currency === "GBP" &&
    typeof checkout.checkout_reference === "string" &&
    checkout.checkout_reference.startsWith(`${order.reference}-`) &&
    Math.round(Number(checkout.amount) * 100) === order.amount_pence
  );
}

/** Confirms a payment with SumUp's API. Webhook bodies and browser redirects are never trusted on their own. */
export async function reconcileCheckout(deps: PrintDeps, order: OrderRow, checkoutId: string): Promise<OrderRow> {
  if (!order.sumup_checkout_ids.includes(checkoutId)) return order;
  const checkout = await deps.sumup.getCheckout(checkoutId);
  if (!checkout || checkout.status !== "PAID") return order;
  if (!checkoutMatchesOrder(checkout, order)) {
    console.error(`SumUp checkout ${checkoutId} is PAID but does not match order ${order.reference}`);
    return order;
  }
  const paid = await deps.store.update(
    order.id,
    {
      status: "paid",
      paid_at: iso(deps.now()),
      sumup_checkout_id: checkoutId,
      sumup_transaction_code: paidTransactionCode(checkout) || null
    },
    ["awaiting_payment"]
  );
  if (!paid) return (await deps.store.getByReference(order.reference)) ?? order;
  return await notifyPaid(deps, paid);
}

async function reconcileAll(deps: PrintDeps, order: OrderRow): Promise<OrderRow> {
  let current = order;
  for (const checkoutId of [...order.sumup_checkout_ids].reverse()) {
    if (current.status !== "awaiting_payment") break;
    current = await reconcileCheckout(deps, current, checkoutId);
  }
  return current;
}

async function startCheckout(deps: PrintDeps, order: OrderRow, token: string): Promise<OrderRow> {
  const attempt = order.sumup_checkout_ids.length + 1;
  if (attempt > MAX_CHECKOUT_ATTEMPTS) {
    throw new HttpError(409, "This order has reached the payment retry limit. Please contact the shop.");
  }
  if (!order.amount_pence) throw new HttpError(409, "This order has not been priced yet.");
  let checkout: SumUpCheckout;
  try {
    checkout = await deps.sumup.createCheckout({
      checkoutReference: `${order.reference}-${attempt}`,
      amountPence: order.amount_pence,
      description: `MH Connect print order ${order.reference}`,
      redirectUrl: statusUrl(deps.config, order.reference, token),
      returnUrl: deps.config.webhookUrl
    });
  } catch (error) {
    console.error("SumUp checkout failed", error);
    throw new HttpError(502, "Card payment could not be started. Please try again in a moment or contact the shop.");
  }
  const updated = await deps.store.update(
    order.id,
    {
      sumup_checkout_id: checkout.id,
      sumup_checkout_url: checkout.hosted_checkout_url ?? null,
      sumup_checkout_created_at: iso(deps.now()),
      sumup_checkout_ids: [...order.sumup_checkout_ids, checkout.id]
    },
    ["awaiting_payment"]
  );
  if (!updated) throw new HttpError(409, "This order changed while payment was starting. Please refresh.");
  return updated;
}

function hasFreshCheckout(deps: PrintDeps, order: OrderRow): boolean {
  if (!order.sumup_checkout_url || !order.sumup_checkout_created_at) return false;
  return deps.now().getTime() - Date.parse(order.sumup_checkout_created_at) < CHECKOUT_REUSE_MS;
}

// ---------- customer routes ----------

interface CreateInput {
  name: string;
  email: string;
  phone: string;
  collection: string;
  notes: string;
  colour: "bw" | "colour";
  sides: "single" | "double";
  copies: number;
  files: { name: string; size: number; type: string }[];
}

export function validateCreateInput(body: Record<string, unknown>): CreateInput {
  const fail = (message: string): never => {
    throw new HttpError(400, message);
  };
  if (text(body.website, 200)) fail("The order could not be accepted.");
  if (body.termsAccepted !== true) fail("Please accept the print and collect terms.");

  const name = text(body.name, 80);
  if (name.length < 2 || name.length > 80 || !/[A-Za-z\u00C0-\u024F]/.test(name) || /https?:|www\./i.test(name)) {
    fail("Please enter your name.");
  }
  const email = text(body.email, 120);
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Please enter a valid email address.");
  const phone = text(body.phone, 30);
  const digits = phone.replace(/\D/g, "");
  if (phone.length > 30 || digits.length < 10 || digits.length > 15) {
    fail("Please enter a phone number we can use, including the area code.");
  }
  const collection = text(body.collection, 80) || COLLECTION_OPTIONS[0];
  if (!COLLECTION_OPTIONS.includes(collection)) fail("Please choose when you would like to collect.");
  const notes = text(body.notes, 500);
  if (notes.length > 500) fail("Please shorten your notes to 500 characters.");
  if ((notes.match(/https?:\/\//gi) || []).length > 2) fail("Please remove links from your notes.");

  const colour = body.colour === "colour" ? "colour" : body.colour === "bw" ? "bw" : fail("Choose black and white or colour.");
  const sides = body.sides === "double" ? "double" : body.sides === "single" ? "single" : fail("Choose single or double-sided.");
  const copies = Number(body.copies);
  if (!Number.isInteger(copies) || copies < 1 || copies > PRINT_LIMITS.maxCopies) {
    fail(`Choose between 1 and ${PRINT_LIMITS.maxCopies} copies.`);
  }

  if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > PRINT_LIMITS.maxFiles) {
    fail(`Upload between 1 and ${PRINT_LIMITS.maxFiles} files.`);
  }
  let totalBytes = 0;
  const files = (body.files as unknown[]).map((raw) => {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const fileName = text(item.name, 200) || "document";
    const size = Number(item.size);
    const type = text(item.type, 40);
    if (!(type in PRINT_FILE_TYPES)) fail(`${fileName} must be a PDF, JPG or PNG file.`);
    if (!Number.isInteger(size) || size < 1 || size > PRINT_LIMITS.maxFileBytes) {
      fail(`${fileName} is larger than ${PRINT_LIMITS.maxFileBytes / 1024 / 1024} MB.`);
    }
    totalBytes += size;
    return { name: fileName.slice(0, 200), size, type };
  });
  if (totalBytes > PRINT_LIMITS.maxTotalBytes) fail(`Files must be ${PRINT_LIMITS.maxTotalBytes / 1024 / 1024} MB or less in total.`);

  return { name, email, phone, collection, notes, colour, sides, copies, files };
}

async function createOrder(req: Request, deps: PrintDeps) {
  const input = validateCreateInput(await readJson(req));
  const recent = await deps.store.countCreatedSince(iso(new Date(deps.now().getTime() - 10 * 60 * 1000)));
  if (recent >= deps.config.maxNewOrdersPer10Min) {
    throw new HttpError(429, "We are receiving a lot of orders right now. Please try again in a few minutes.");
  }

  const token = makeAccessToken();
  const tokenHash = await hashToken(token);
  const id = crypto.randomUUID();
  const files: PrintFile[] = input.files.map((file, index) => ({
    path: `${id}/${index + 1}-${safeFileName(file.name, file.type)}`,
    name: file.name,
    size: file.size,
    type: file.type
  }));

  let order: OrderRow | null = null;
  for (let attempt = 0; attempt < 4 && !order; attempt++) {
    try {
      order = await deps.store.insert({
        id,
        reference: makeReference(deps.now()),
        access_token_hash: tokenHash,
        status: "uploading",
        customer_name: input.name,
        customer_email: input.email,
        customer_phone: input.phone,
        collection_preference: input.collection,
        notes: input.notes,
        colour: input.colour,
        sides: input.sides,
        copies: input.copies,
        files
      });
    } catch (error) {
      if (!(error instanceof DuplicateReferenceError)) throw error;
    }
  }
  if (!order) throw new HttpError(503, "Please try again in a moment.");

  const uploads = [];
  for (const [index, file] of files.entries()) {
    uploads.push({ index, url: await deps.files.createUploadUrl(file.path) });
  }
  return { reference: order.reference, token, uploads };
}

async function rejectUpload(deps: PrintDeps, order: OrderRow, message: string): Promise<never> {
  const cancelled = await deps.store.update(
    order.id,
    { status: "cancelled", cancelled_at: iso(deps.now()), staff_note: `Rejected at upload: ${message}`.slice(0, 500) },
    ["uploading"]
  );
  if (cancelled) await deleteOrderFiles(deps, cancelled);
  throw new HttpError(422, `${message} Please start a new order.`);
}

async function quoteOrder(req: Request, deps: PrintDeps) {
  const body = await readJson(req);
  const token = String(body.token ?? "");
  let order = await loadOrderForCustomer(deps, body.reference, token);

  if (order.status === "awaiting_payment") {
    if (!hasFreshCheckout(deps, order)) order = await startCheckout(deps, order, token);
    return { ...publicView(order), payUrl: order.sumup_checkout_url, statusUrl: statusUrl(deps.config, order.reference, token) };
  }
  if (order.status !== "uploading") return { ...publicView(order), payUrl: null, statusUrl: statusUrl(deps.config, order.reference, token) };

  const pricedFiles: PrintFile[] = [];
  for (const file of order.files) {
    const bytes = await deps.files.download(file.path);
    if (!bytes) return await rejectUpload(deps, order, `${file.name} did not finish uploading.`);
    if (bytes.byteLength > PRINT_LIMITS.maxFileBytes) return await rejectUpload(deps, order, `${file.name} is too large.`);
    const detected = sniffFileType(bytes);
    if (!detected) return await rejectUpload(deps, order, `${file.name} is not a PDF, JPG or PNG file.`);
    const counted = await countPrintablePages(bytes, detected);
    if (!counted.ok) return await rejectUpload(deps, order, `${file.name} ${counted.error}`);
    pricedFiles.push({ ...file, type: detected, size: bytes.byteLength, pages: counted.pages });
  }

  const quote = quotePrintJob({
    filePages: pricedFiles.map((file) => file.pages as number),
    colour: order.colour,
    sides: order.sides,
    copies: order.copies
  });
  if (!quote.ok) return await rejectUpload(deps, order, quote.error ?? "This order could not be priced.");

  const priced = await deps.store.update(
    order.id,
    {
      status: "awaiting_payment",
      files: pricedFiles,
      page_count: quote.pages,
      printed_sides: quote.printedSides,
      amount_pence: quote.totalPence,
      price_lines: quote.lines
    },
    ["uploading"]
  );
  if (!priced) {
    const latest = (await deps.store.getByReference(order.reference)) ?? order;
    return { ...publicView(latest), payUrl: latest.sumup_checkout_url, statusUrl: statusUrl(deps.config, order.reference, token) };
  }
  order = await startCheckout(deps, priced, token);
  return { ...publicView(order), payUrl: order.sumup_checkout_url, statusUrl: statusUrl(deps.config, order.reference, token) };
}

async function orderStatus(req: Request, deps: PrintDeps) {
  const url = new URL(req.url);
  let order = await loadOrderForCustomer(deps, url.searchParams.get("ref"), url.searchParams.get("token"));
  if (order.status === "awaiting_payment" && order.sumup_checkout_ids.length) {
    try {
      order = await reconcileAll(deps, order);
    } catch (error) {
      console.error("Status reconcile failed", error);
    }
  }
  return publicView(order);
}

async function payOrder(req: Request, deps: PrintDeps) {
  const body = await readJson(req);
  const token = String(body.token ?? "");
  let order = await loadOrderForCustomer(deps, body.reference, token);
  if (order.status === "awaiting_payment") order = await reconcileAll(deps, order);
  if (order.status !== "awaiting_payment") return { ...publicView(order), payUrl: null };
  if (!hasFreshCheckout(deps, order)) order = await startCheckout(deps, order, token);
  return { ...publicView(order), payUrl: order.sumup_checkout_url };
}

export async function handlePrintOrder(req: Request, deps: PrintDeps): Promise<Response> {
  const cors = corsHeaders(req, deps.config.allowedOrigins);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const route = routeName(req);
    if (req.method === "POST" && route === "create") return json(await createOrder(req, deps), 200, cors);
    if (req.method === "POST" && route === "quote") return json(await quoteOrder(req, deps), 200, cors);
    if (req.method === "GET" && route === "status") return json(await orderStatus(req, deps), 200, cors);
    if (req.method === "POST" && route === "pay") return json(await payOrder(req, deps), 200, cors);
    return json({ error: "Not found." }, 404, cors);
  } catch (error) {
    return errorResponse(error, cors);
  }
}

function errorResponse(error: unknown, headers: Record<string, string>): Response {
  if (error instanceof HttpError) return json({ error: error.message, ...error.extra }, error.status, headers);
  console.error(error);
  return json({ error: "Something went wrong. Please try again or contact the shop." }, 500, headers);
}

// ---------- SumUp webhook ----------

export async function handleSumUpWebhook(req: Request, deps: PrintDeps): Promise<Response> {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  let body: Record<string, unknown>;
  try {
    body = await readJson(req, 10_000);
  } catch {
    return new Response(null, { status: 204 });
  }
  const checkoutId = typeof body.id === "string" ? body.id : "";
  if (body.event_type !== "CHECKOUT_STATUS_CHANGED" || !checkoutId) return new Response(null, { status: 204 });

  try {
    const order = await deps.store.getByCheckoutId(checkoutId);
    if (order && order.status === "awaiting_payment") await reconcileCheckout(deps, order, checkoutId);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("SumUp webhook processing failed", error);
    return new Response(null, { status: 500 });
  }
}

// ---------- staff routes ----------

const STAFF_SCOPES: Record<string, OrderStatus[]> = {
  active: ["paid", "printing", "ready"],
  awaiting: ["uploading", "awaiting_payment"],
  finished: ["collected", "cancelled", "expired"]
};

async function staffOrders(req: Request, deps: PrintDeps) {
  const scope = new URL(req.url).searchParams.get("scope") ?? "active";
  const statuses = STAFF_SCOPES[scope];
  if (!statuses) throw new HttpError(400, "Unknown order list.");
  const orders = await deps.store.list({ statuses, limit: scope === "active" ? 200 : 60 });
  return { scope, orders: orders.map(staffView) };
}

async function staffFileUrl(req: Request, deps: PrintDeps) {
  const body = await readJson(req);
  const order = await deps.store.getByReference(String(body.reference ?? "").toUpperCase());
  if (!order) throw new HttpError(404, "Order not found.");
  if (order.files_deleted_at) throw new HttpError(410, "The files for this order have been deleted.");
  const file = order.files[Number(body.index)];
  if (!file) throw new HttpError(404, "File not found.");
  return { url: await deps.files.createDownloadUrl(file.path, 300, file.name) };
}

async function staffSetStatus(req: Request, deps: PrintDeps) {
  const body = await readJson(req);
  const order = await deps.store.getByReference(String(body.reference ?? "").toUpperCase());
  if (!order) throw new HttpError(404, "Order not found.");
  const target = String(body.status ?? "") as OrderStatus;
  const allowed = STAFF_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(target)) {
    throw new HttpError(409, `An order that is ${STATUS_LABELS[order.status].toLowerCase()} cannot be moved to that status.`);
  }
  const note = text(body.note, 500);
  if (target === "cancelled" && note.length < 3) throw new HttpError(400, "Add a short reason before cancelling.");

  const now = iso(deps.now());
  const patch: Partial<OrderRow> = { status: target };
  if (target === "printing") patch.printing_at = now;
  if (target === "ready") patch.ready_at = now;
  if (target === "collected") patch.collected_at = now;
  if (target === "cancelled") patch.cancelled_at = now;
  if (note) patch.staff_note = note.slice(0, 500);

  let updated = await deps.store.update(order.id, patch, [order.status]);
  if (!updated) throw new HttpError(409, "This order was updated by someone else. Refresh and try again.");
  if (target === "ready") updated = await notifyReady(deps, updated);
  return {
    order: staffView(updated),
    message:
      target === "cancelled"
        ? "Order cancelled. Refund the payment in the SumUp dashboard using the transaction code."
        : target === "ready" && !updated.notified_ready_at
          ? "Marked ready, but the customer email could not be sent. Please message the customer."
          : "Order updated."
  };
}

export async function handlePrintStaff(req: Request, deps: PrintDeps): Promise<Response> {
  const cors = corsHeaders(req, deps.config.allowedOrigins);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const staff = await deps.auth.getStaff(bearerToken(req));
    if (!staff) throw new HttpError(401, "Please sign in with a staff account.");
    const route = routeName(req);
    if (req.method === "GET" && route === "orders") return json(await staffOrders(req, deps), 200, cors);
    if (req.method === "POST" && route === "file-url") return json(await staffFileUrl(req, deps), 200, cors);
    if (req.method === "POST" && route === "status") return json(await staffSetStatus(req, deps), 200, cors);
    return json({ error: "Not found." }, 404, cors);
  } catch (error) {
    return errorResponse(error, cors);
  }
}

// ---------- scheduled maintenance ----------

export async function runMaintenance(deps: PrintDeps) {
  const now = deps.now().getTime();
  const result = { paidLate: 0, expired: 0, filesDeleted: 0, notificationsSent: 0 };

  const stale = await deps.store.list({
    statuses: ["uploading", "awaiting_payment"],
    createdBefore: iso(new Date(now - deps.config.unpaidExpiryHours * HOUR_MS)),
    limit: 200
  });
  for (const order of stale) {
    let current = order;
    if (current.status === "awaiting_payment") {
      try {
        current = await reconcileAll(deps, current);
      } catch (error) {
        console.error(`Could not check payment for ${order.reference}`, error);
        continue;
      }
      if (current.status === "paid") {
        result.paidLate++;
        continue;
      }
    }
    const expired = await deps.store.update(current.id, { status: "expired", expired_at: iso(deps.now()) }, [current.status]);
    if (expired) {
      result.expired++;
      await deleteOrderFiles(deps, expired);
      result.filesDeleted++;
    }
  }

  const graceCutoff = now - deps.config.finishedFileGraceHours * HOUR_MS;
  const finished = await deps.store.list({ statuses: ["collected", "cancelled", "expired"], withFiles: true, limit: 500 });
  for (const order of finished) {
    const finishedAt = Date.parse(order.collected_at ?? order.cancelled_at ?? order.expired_at ?? order.updated_at);
    if (finishedAt <= graceCutoff) {
      await deleteOrderFiles(deps, order);
      result.filesDeleted++;
    }
  }

  const retained = await deps.store.list({
    withFiles: true,
    createdBefore: iso(new Date(now - deps.config.retentionDays * 24 * HOUR_MS)),
    limit: 500
  });
  for (const order of retained) {
    await deleteOrderFiles(deps, order);
    result.filesDeleted++;
  }

  const recent = await deps.store.list({ statuses: ["paid", "printing", "ready"], limit: 200 });
  for (const order of recent) {
    if (!order.notified_paid_at) {
      const updated = await notifyPaid(deps, order);
      if (updated.notified_paid_at) result.notificationsSent++;
    }
    if (order.status === "ready" && !order.notified_ready_at) {
      const updated = await notifyReady(deps, order);
      if (updated.notified_ready_at) result.notificationsSent++;
    }
  }
  return result;
}

export async function handleMaintenance(req: Request, deps: PrintDeps): Promise<Response> {
  const secret = req.headers.get("x-cron-secret") ?? "";
  try {
    if (!secret || !(await deps.auth.isCronSecret(secret))) return json({ error: "Unauthorised." }, 401);
    return json(await runMaintenance(deps), 200);
  } catch (error) {
    console.error("Print maintenance failed", error);
    return json({ error: "Maintenance failed." }, 500);
  }
}
