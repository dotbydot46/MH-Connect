import { PRINT_ORDER_CONFIG, PRINT_ORDERING_ENABLED, printFunctionsUrl } from "../print-config.js";

const REFRESH_MS = 30000;
const ACTIONS = {
  paid: [
    { status: "printing", label: "Start printing", primary: true },
    { status: "ready", label: "Mark ready" }
  ],
  printing: [
    { status: "ready", label: "Mark ready – email customer", primary: true },
    { status: "paid", label: "Back to queue" }
  ],
  ready: [
    { status: "collected", label: "Collected", primary: true },
    { status: "printing", label: "Back to printing" }
  ],
  collected: [{ status: "ready", label: "Undo collected" }]
};
const CANCELLABLE = new Set(["paid", "printing", "ready"]);

const el = (selector) => document.querySelector(selector);
const loginSection = el("[data-staff-login]");
const loginForm = el("[data-staff-login-form]");
const loginStatus = el("[data-staff-login-status]");
const app = el("[data-staff-app]");
const list = el("[data-staff-list]");
const summary = el("[data-staff-summary]");
const message = el("[data-staff-message]");
const search = el("[data-staff-search]");
const userBox = el("[data-staff-user]");

let supabase = null;
let devToken = "";
let scope = "active";
let orders = [];
let knownActive = null;
let timer = 0;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit"
});
const when = (value) => (value ? timeFormat.format(new Date(value)) : "");

function whatsappLink(phone) {
  let digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `44${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

function showMessage(text, state = "success") {
  message.hidden = !text;
  message.dataset.state = state;
  message.textContent = text;
}

async function client() {
  if (!supabase) {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    supabase = createClient(PRINT_ORDER_CONFIG.supabaseUrl, PRINT_ORDER_CONFIG.supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  }
  return supabase;
}

async function accessToken() {
  if (PRINT_ORDER_CONFIG.staffDevToken) return devToken;
  const { data } = await (await client()).auth.getSession();
  return data.session?.access_token ?? "";
}

async function api(path, { method = "GET", body } = {}) {
  const token = await accessToken();
  const response = await fetch(`${printFunctionsUrl()}/print-staff/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    showLogin("Your session has ended. Please sign in again.");
    throw new Error(data.error || "Please sign in.");
  }
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function orderCard(order) {
  const quote = order.quote;
  const files = quote.files
    .map(
      (file, index) =>
        `<button type="button" class="btn btn-outline staff-file" data-file="${index}" ${order.filesAvailable ? "" : "disabled"}>
          Open ${escapeHtml(file.name)} <small>${escapeHtml(file.pages ?? "?")} p</small>
        </button>`
    )
    .join("");
  const actions = (ACTIONS[order.status] || [])
    .map(
      (action) =>
        `<button type="button" class="btn ${action.primary ? "btn-gold" : "btn-outline"}" data-set-status="${action.status}">${escapeHtml(action.label)}</button>`
    )
    .join("");
  const timeline = [
    ["Ordered", order.createdAt],
    ["Paid", order.paidAt],
    ["Printing", order.printingAt],
    ["Ready", order.readyAt],
    ["Collected", order.collectedAt],
    ["Cancelled", order.cancelledAt]
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label} ${escapeHtml(when(value))}`)
    .join(" · ");

  return `
    <article class="staff-order" data-status="${escapeHtml(order.status)}" data-reference="${escapeHtml(order.reference)}">
      <header class="staff-order__head">
        <div>
          <strong class="staff-order__ref">${escapeHtml(order.reference)}</strong>
          <span class="staff-pill" data-status="${escapeHtml(order.status)}">${escapeHtml(order.statusLabel)}</span>
        </div>
        <strong class="staff-order__amount">${escapeHtml(quote.total || "–")}</strong>
      </header>
      <p class="staff-order__meta">${timeline}</p>
      <div class="staff-order__grid">
        <div>
          <h3>Customer</h3>
          <p><strong>${escapeHtml(order.customer.name)}</strong></p>
          <p><a href="tel:${escapeHtml(order.customer.phone.replace(/[^\d+]/g, ""))}">${escapeHtml(order.customer.phone)}</a> · <a href="${escapeHtml(whatsappLink(order.customer.phone))}" target="_blank" rel="noopener">WhatsApp</a></p>
          <p><a href="mailto:${escapeHtml(order.customer.email)}?subject=${encodeURIComponent(`Your MH Connect print order ${order.reference}`)}">${escapeHtml(order.customer.email)}</a></p>
          <p>Collect: ${escapeHtml(order.collectionPreference)}</p>
        </div>
        <div>
          <h3>Print job</h3>
          <p><strong>${escapeHtml(quote.colourLabel)} · ${escapeHtml(quote.sidesLabel)} · ${escapeHtml(quote.copies)} cop${quote.copies === 1 ? "y" : "ies"}</strong></p>
          <p>${escapeHtml(quote.pages ?? "?")} pages in total → ${escapeHtml(quote.printedSides ?? "?")} printed pages (A4)</p>
          ${order.notes ? `<p class="staff-order__notes">Customer note: ${escapeHtml(order.notes)}</p>` : ""}
          ${order.staffNote ? `<p class="staff-order__notes">Staff note: ${escapeHtml(order.staffNote)}</p>` : ""}
          ${order.sumupTransactionCode ? `<p>SumUp transaction: <code>${escapeHtml(order.sumupTransactionCode)}</code></p>` : ""}
          ${order.status === "ready" && !order.customerNotifiedReady ? `<p class="staff-order__warn">Ready email not sent yet. Message the customer.</p>` : ""}
          ${order.status === "paid" && !order.staffNotifiedPaid ? `<p class="staff-order__warn">Order alert not delivered. Check the n8n workflow.</p>` : ""}
        </div>
      </div>
      <div class="staff-order__files">${order.filesAvailable ? files : "<p>Files deleted after the retention period.</p>"}</div>
      <div class="staff-order__actions">
        ${actions}
        ${CANCELLABLE.has(order.status) ? `<button type="button" class="staff-cancel" data-cancel>Cancel order</button>` : ""}
      </div>
    </article>`;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const visible = orders.filter((order) =>
    !query ||
    [order.reference, order.customer.name, order.customer.phone, order.customer.email].some((value) =>
      String(value).toLowerCase().includes(query)
    )
  );
  if (scope === "active") {
    const counts = { paid: 0, printing: 0, ready: 0 };
    for (const order of orders) counts[order.status] = (counts[order.status] || 0) + 1;
    summary.textContent = `${counts.paid} to print · ${counts.printing} printing · ${counts.ready} waiting for collection`;
    document.title = `${counts.paid ? `(${counts.paid}) ` : ""}Print Orders | MH Connect Staff`;
  } else {
    summary.textContent = `${orders.length} order${orders.length === 1 ? "" : "s"}`;
  }
  list.innerHTML = visible.length
    ? visible.map(orderCard).join("")
    : `<p class="staff-empty">${query ? "No orders match your search." : "No orders here right now."}</p>`;
}

async function load({ quiet = false } = {}) {
  window.clearTimeout(timer);
  try {
    const data = await api(`orders?scope=${scope}`);
    orders = data.orders;
    if (scope === "active") {
      const refs = new Set(orders.map((order) => order.reference));
      if (knownActive) {
        const fresh = orders.filter((order) => order.status === "paid" && !knownActive.has(order.reference));
        if (fresh.length) showMessage(`New paid order${fresh.length > 1 ? "s" : ""}: ${fresh.map((order) => order.reference).join(", ")}`, "success");
      }
      knownActive = refs;
    }
    render();
    if (!quiet) showMessage("");
  } catch (error) {
    showMessage(error.message, "error");
  } finally {
    timer = window.setTimeout(() => load({ quiet: true }), REFRESH_MS);
  }
}

list.addEventListener("click", async (event) => {
  const card = event.target.closest("[data-reference]");
  if (!card) return;
  const reference = card.dataset.reference;
  const fileButton = event.target.closest("[data-file]");
  const statusButton = event.target.closest("[data-set-status]");
  const cancelButton = event.target.closest("[data-cancel]");

  if (fileButton) {
    const popup = window.open("", "_blank");
    try {
      const { url } = await api("file-url", { method: "POST", body: { reference, index: Number(fileButton.dataset.file) } });
      if (popup) popup.location.href = url;
      else window.location.href = url;
    } catch (error) {
      popup?.close();
      showMessage(error.message, "error");
    }
    return;
  }

  let status = statusButton?.dataset.setStatus;
  let note = "";
  if (cancelButton) {
    note = window.prompt(`Why is ${reference} being cancelled? The customer must be refunded in the SumUp dashboard.`) || "";
    if (!note.trim()) return;
    status = "cancelled";
  }
  if (!status) return;

  card.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
  });
  try {
    const result = await api("status", { method: "POST", body: { reference, status, note } });
    showMessage(`${reference}: ${result.message}`, result.message.startsWith("Order updated") ? "success" : "warning");
    await load({ quiet: true });
  } catch (error) {
    showMessage(error.message, "error");
    render();
  }
});

document.querySelectorAll("[data-scope]").forEach((tab) => {
  tab.addEventListener("click", () => {
    scope = tab.dataset.scope;
    document.querySelectorAll("[data-scope]").forEach((item) => item.setAttribute("aria-selected", String(item === tab)));
    orders = [];
    list.innerHTML = "";
    load();
  });
});
search.addEventListener("input", render);
el("[data-staff-refresh]").addEventListener("click", () => load());

function showLogin(text = "") {
  window.clearTimeout(timer);
  app.hidden = true;
  userBox.hidden = true;
  loginSection.hidden = false;
  loginStatus.hidden = !text;
  loginStatus.dataset.state = "warning";
  loginStatus.textContent = text;
}

function showApp(email) {
  loginSection.hidden = true;
  app.hidden = false;
  userBox.hidden = false;
  el("[data-staff-email]").textContent = email;
  load();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = loginForm.elements.email.value.trim();
  const password = loginForm.elements.password.value;
  loginStatus.hidden = false;
  loginStatus.dataset.state = "pending";
  loginStatus.textContent = "Signing in…";
  if (PRINT_ORDER_CONFIG.staffDevToken) {
    devToken = PRINT_ORDER_CONFIG.staffDevToken;
    showApp(email);
    return;
  }
  const { data, error } = await (await client()).auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    loginStatus.dataset.state = "error";
    loginStatus.textContent = "Sign in failed. Check the email and password.";
    return;
  }
  loginForm.reset();
  showApp(data.session.user.email);
});

el("[data-staff-signout]").addEventListener("click", async () => {
  devToken = "";
  knownActive = null;
  if (!PRINT_ORDER_CONFIG.staffDevToken) await (await client()).auth.signOut();
  showLogin("");
});

async function start() {
  if (!PRINT_ORDERING_ENABLED) {
    el("[data-staff-disabled]").hidden = false;
    return;
  }
  if (PRINT_ORDER_CONFIG.staffDevToken) {
    showLogin("");
    return;
  }
  const { data } = await (await client()).auth.getSession();
  if (data.session) showApp(data.session.user.email);
  else showLogin("");
}

start();
