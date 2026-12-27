import { PRINT_ORDER_CONFIG, PRINT_ORDERING_ENABLED, printFunctionsUrl } from "./print-config.js";
import {
  BULK_MIN_SIDES,
  COLOUR_LABELS,
  formatPence,
  PRINT_FILE_TYPES,
  PRINT_LIMITS,
  PRINT_PRICES_PENCE,
  SIDES_LABELS
} from "./print-pricing.js";

const SAVED_ORDERS_KEY = "mh_print_orders";
const MB = 1024 * 1024;
const MIN_FILL_MS = 2500;
const EXTENSION_TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
const STATUS_STEPS = ["paid", "printing", "ready", "collected"];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function track(eventName, params = {}) {
  try {
    if (window.localStorage.getItem("mh_analytics_consent") !== "granted" || typeof window.gtag !== "function") return;
  } catch {
    return;
  }
  window.gtag("event", eventName, { event_category: "mh_connect", page_path: window.location.pathname, ...params });
}

function savedOrders() {
  try {
    const value = JSON.parse(window.localStorage.getItem(SAVED_ORDERS_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item) => item && item.reference && item.token) : [];
  } catch {
    return [];
  }
}

function saveOrder(reference, token) {
  const next = [{ reference, token, savedAt: Date.now() }, ...savedOrders().filter((item) => item.reference !== reference)].slice(0, 5);
  try {
    window.localStorage.setItem(SAVED_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // The status link in the confirmation still works without browser storage.
  }
}

function statusPageUrl(reference, token) {
  return `print-order.html?ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`;
}

async function callApi(path, { method = "POST", body, query } = {}) {
  const url = new URL(`${printFunctionsUrl()}/print-order/${path}`);
  for (const [key, value] of Object.entries(query || {})) url.searchParams.set(key, value);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error("We could not reach the order system. Check your connection and try again.");
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    // Some gateway errors have no JSON body.
  }
  if (!response.ok) {
    const error = new Error(data.error || "Something went wrong. Please try again or contact the shop.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function uploadFile(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file, file.name);
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    if (PRINT_ORDER_CONFIG.supabasePublishableKey) xhr.setRequestHeader("apikey", PRINT_ORDER_CONFIG.supabasePublishableKey);
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`${file.name} could not be uploaded. Please try again.`));
    });
    xhr.addEventListener("error", () => reject(new Error(`${file.name} could not be uploaded. Check your connection and try again.`)));
    xhr.send(body);
  });
}

function fileType(file) {
  if (file.type in PRINT_FILE_TYPES) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  return EXTENSION_TYPES[extension] || "";
}

function formatSize(bytes) {
  return bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function quoteLinesHtml(quote) {
  const lines = (quote.lines || [])
    .map(
      (line) =>
        `<div><dt>${escapeHtml(line.label)} × ${escapeHtml(formatPence(line.unitPence))}</dt><dd>${escapeHtml(formatPence(line.totalPence))}</dd></div>`
    )
    .join("");
  return `<dl class="print-quote__lines">${lines}<div class="print-quote__total"><dt>Total to pay</dt><dd>${escapeHtml(quote.total || "")}</dd></div></dl>`;
}

function jobSummaryHtml(quote) {
  const files = (quote.files || [])
    .map((file) => `<li><span>${escapeHtml(file.name)}</span><small>${escapeHtml(file.pages ?? "?")} page${file.pages === 1 ? "" : "s"}</small></li>`)
    .join("");
  return `
    <ul class="print-quote__files">${files}</ul>
    <p class="print-quote__spec">${escapeHtml(quote.colourLabel)} · ${escapeHtml(quote.sidesLabel)} · ${escapeHtml(quote.copies)} cop${quote.copies === 1 ? "y" : "ies"} · ${escapeHtml(quote.printedSides)} printed page${quote.printedSides === 1 ? "" : "s"} · A4</p>`;
}

// ---------- order form on printing.html ----------

function initOrderForm() {
  const section = document.querySelector("[data-print-order]");
  const form = document.querySelector("[data-print-order-form]");
  if (!section || !form) return;
  if (!PRINT_ORDERING_ENABLED) return;

  section.hidden = false;
  document.querySelectorAll("[data-print-order-link]").forEach((link) => {
    link.hidden = false;
  });

  const readyAt = Date.now();
  const fileInput = form.querySelector("[data-print-files]");
  const dropzone = form.querySelector("[data-print-dropzone]");
  const fileList = form.querySelector("[data-print-file-list]");
  const status = form.querySelector("[data-print-status-message]");
  const rateText = form.querySelector("[data-print-rate]");
  const submit = form.querySelector("[data-print-submit]");
  const quotePanel = section.querySelector("[data-print-quote]");
  let selected = [];

  const setStatus = (message, state = "pending") => {
    status.hidden = !message;
    status.dataset.state = state;
    status.textContent = message;
  };

  const updateRate = () => {
    const colour = form.elements.colour.value;
    const sides = form.elements.sides.value;
    const prices = PRINT_PRICES_PENCE[colour];
    rateText.textContent =
      sides === "double"
        ? `${COLOUR_LABELS[colour]}, double-sided: ${formatPence(prices.double)} per sheet (2 pages).`
        : `${COLOUR_LABELS[colour]}: ${formatPence(prices.single)} per page, or ${formatPence(prices.bulk)} each for ${BULK_MIN_SIDES}+ pages.`;
  };

  const renderFiles = () => {
    fileList.innerHTML = selected
      .map(
        (file, index) => `
        <li>
          <span class="print-file-list__name">${escapeHtml(file.name)}</span>
          <small>${escapeHtml(PRINT_FILE_TYPES[fileType(file)])} · ${escapeHtml(formatSize(file.size))}</small>
          <button type="button" class="print-file-list__remove" data-remove-file="${index}" aria-label="Remove ${escapeHtml(file.name)}">Remove</button>
        </li>`
      )
      .join("");
    fileList.hidden = selected.length === 0;
    dropzone.classList.toggle("has-files", selected.length > 0);
  };

  const addFiles = (files) => {
    const problems = [];
    for (const file of files) {
      if (selected.length >= PRINT_LIMITS.maxFiles) {
        problems.push(`You can upload up to ${PRINT_LIMITS.maxFiles} files per order.`);
        break;
      }
      if (!fileType(file)) {
        problems.push(`${file.name} is not a PDF, JPG or PNG. Save Word files as PDF first.`);
        continue;
      }
      if (file.size > PRINT_LIMITS.maxFileBytes) {
        problems.push(`${file.name} is larger than ${PRINT_LIMITS.maxFileBytes / MB} MB.`);
        continue;
      }
      if (file.size === 0) {
        problems.push(`${file.name} is empty.`);
        continue;
      }
      const total = selected.reduce((sum, item) => sum + item.size, 0) + file.size;
      if (total > PRINT_LIMITS.maxTotalBytes) {
        problems.push(`Files must be ${PRINT_LIMITS.maxTotalBytes / MB} MB or less in total.`);
        break;
      }
      selected.push(file);
    }
    renderFiles();
    setStatus(problems.join(" "), problems.length ? "error" : "pending");
  };

  fileInput.addEventListener("change", () => {
    addFiles([...fileInput.files]);
    fileInput.value = "";
  });
  ["dragenter", "dragover"].forEach((name) =>
    dropzone.addEventListener(name, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragging");
    })
  );
  ["dragleave", "drop"].forEach((name) =>
    dropzone.addEventListener(name, () => dropzone.classList.remove("is-dragging"))
  );
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    addFiles([...(event.dataTransfer?.files || [])]);
  });
  fileList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-file]");
    if (!button) return;
    selected.splice(Number(button.dataset.removeFile), 1);
    renderFiles();
    setStatus("");
  });
  form.addEventListener("change", (event) => {
    if (event.target.name === "colour" || event.target.name === "sides") updateRate();
  });
  updateRate();

  const resetForm = () => {
    selected = [];
    renderFiles();
    form.reset();
    updateRate();
    setStatus("");
    quotePanel.hidden = true;
    quotePanel.innerHTML = "";
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const showQuote = (result, reference, token) => {
    const quote = result.quote;
    form.hidden = true;
    quotePanel.hidden = false;
    quotePanel.innerHTML = `
      <p class="eyebrow">Step 2 of 3 · Pay</p>
      <h3>Your print order is ready to pay</h3>
      <p class="print-quote__ref">Order reference <strong>${escapeHtml(reference)}</strong></p>
      ${jobSummaryHtml(quote)}
      ${quoteLinesHtml(quote)}
      ${
        result.payUrl
          ? `<a class="btn btn-gold full" href="${escapeHtml(result.payUrl)}" data-print-pay>Pay ${escapeHtml(quote.total)} securely</a>
             <p class="print-quote__note">You pay on SumUp's secure page by card, Apple Pay or Google Pay. We start printing once the payment is confirmed and email you when it is ready to collect.</p>`
          : `<p class="form-status" data-state="warning">Payment could not be started yet. Use the order status page to try again.</p>`
      }
      <div class="print-quote__actions">
        <a class="text-link" href="${escapeHtml(statusPageUrl(reference, token))}">Track this order <span>→</span></a>
        <button type="button" class="print-quote__restart" data-print-restart>Start a different order</button>
      </div>`;
    quotePanel.querySelector("[data-print-restart]").addEventListener("click", resetForm);
    quotePanel.querySelector("[data-print-pay]")?.addEventListener("click", () => {
      track("begin_checkout", { currency: "GBP", value: (quote.totalPence || 0) / 100, items: "print_order" });
    });
    quotePanel.scrollIntoView({ behavior: "smooth", block: "start" });
    quotePanel.querySelector("h3").focus?.();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.dataset.submitting === "true") return;
    if (String(form.elements.website?.value || "").trim()) return;
    if (!selected.length) {
      setStatus("Choose at least one PDF, JPG or PNG file to print.", "error");
      dropzone.focus();
      return;
    }
    if (!form.reportValidity()) return;
    if (Date.now() - readyAt < MIN_FILL_MS) {
      setStatus("Please check your details, then press the button again.", "warning");
      return;
    }

    const copies = Number(form.elements.copies.value);
    const payload = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      collection: form.elements.collection.value,
      notes: form.elements.notes.value.trim(),
      colour: form.elements.colour.value,
      sides: form.elements.sides.value,
      copies,
      termsAccepted: form.elements.terms.checked,
      website: form.elements.website.value,
      files: selected.map((file) => ({ name: file.name, size: file.size, type: fileType(file) }))
    };

    form.dataset.submitting = "true";
    submit.disabled = true;
    form.setAttribute("aria-busy", "true");
    try {
      setStatus("Creating your order…");
      const created = await callApi("create", { body: payload });
      saveOrder(created.reference, created.token);
      track("form_start", { form_id: "print-order-form", enquiry_type: "Online print order" });

      for (const upload of created.uploads) {
        const file = selected[upload.index];
        await uploadFile(upload.url, file, (fraction) => {
          setStatus(`Uploading file ${upload.index + 1} of ${created.uploads.length} (${Math.round(fraction * 100)}%)…`);
        });
      }

      setStatus("Counting pages and calculating your price…");
      const result = await callApi("quote", { body: { reference: created.reference, token: created.token } });
      setStatus("");
      track("generate_lead", { enquiry_type: "Online print order", contact_method: "print_order", form_id: "print-order-form" });
      showQuote(result, created.reference, created.token);
    } catch (error) {
      setStatus(error.message, "error");
      if (error.status === 422) {
        selected = [];
        renderFiles();
      }
    } finally {
      form.dataset.submitting = "false";
      submit.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });
}

// ---------- status page on print-order.html ----------

function statusTrackHtml(status) {
  const current = STATUS_STEPS.indexOf(status);
  const labels = { paid: "Paid", printing: "Printing", ready: "Ready to collect", collected: "Collected" };
  return `<ol class="print-track" aria-label="Order progress">${STATUS_STEPS.map((step, index) => {
    const state = current === -1 ? "todo" : index < current ? "done" : index === current ? "current" : "todo";
    return `<li class="print-track__step" data-state="${state}"${state === "current" ? ' aria-current="step"' : ""}><span aria-hidden="true">${index + 1}</span>${labels[step]}</li>`;
  }).join("")}</ol>`;
}

function statusMessage(order) {
  switch (order.status) {
    case "awaiting_payment":
      return "We have your files but the payment has not been confirmed yet. If you have just paid, this page updates automatically in a few seconds.";
    case "paid":
      return "Thank you, your payment is confirmed. Your order is in the print queue and we will email you when it is ready.";
    case "printing":
      return "Your order is being printed now. We will email you when it is ready.";
    case "ready":
      return "Your order is ready. Collect it from MH Connect, 59 Lower Addiscombe Road, Croydon CR0 6PQ (Mon–Sat 9:00 AM – 7:30 PM). Please show your order reference.";
    case "collected":
      return "This order has been collected. Thank you for using MH Connect.";
    case "cancelled":
      return "This order was cancelled. If you paid, the refund goes back to your card. Contact the shop if you have any questions.";
    case "expired":
      return "This order was not paid within 24 hours, so it expired and the files were deleted. You are welcome to place a new order.";
    default:
      return "We are still waiting for your files to finish uploading. Please start a new order if this does not change.";
  }
}

function initStatusPage() {
  const root = document.querySelector("[data-print-status]");
  if (!root) return;
  const body = root.querySelector("[data-print-status-body]");

  if (!PRINT_ORDERING_ENABLED) {
    body.innerHTML = `<p>Online print ordering is not available yet. Please <a href="printing.html">visit the printing page</a> to send your documents by email or WhatsApp.</p>`;
    return;
  }

  const params = new URLSearchParams(window.location.search);
  let reference = (params.get("ref") || "").toUpperCase();
  let token = params.get("token") || "";
  if (!reference || !token) {
    const latest = savedOrders()[0];
    if (latest) ({ reference, token } = latest);
  }
  if (!reference || !token) {
    body.innerHTML = `<p>We could not find an order on this device. Use the link from your order confirmation, or <a href="printing.html#print-order">start a new print order</a>.</p>`;
    return;
  }
  saveOrder(reference, token);

  let timer = 0;
  let polls = 0;
  let paidTracked = false;

  const render = (order) => {
    const others = savedOrders().filter((item) => item.reference !== order.reference);
    body.innerHTML = `
      <div class="print-status-card" data-status="${escapeHtml(order.status)}">
        <p class="eyebrow">Order ${escapeHtml(order.reference)}</p>
        <h2 tabindex="-1" data-print-status-heading>${escapeHtml(order.statusLabel)}</h2>
        <p class="print-status-card__message">${escapeHtml(statusMessage(order))}</p>
        ${["paid", "printing", "ready", "collected"].includes(order.status) ? statusTrackHtml(order.status) : ""}
        ${order.canPay ? `<button type="button" class="btn btn-gold" data-print-pay-now>Pay ${escapeHtml(order.quote.total || "")} securely</button>` : ""}
        <p class="form-status" data-print-pay-error hidden></p>
      </div>
      <div class="print-status-details">
        <h3>Order details</h3>
        ${jobSummaryHtml(order.quote)}
        ${order.quote.total ? quoteLinesHtml(order.quote) : ""}
        <p class="print-quote__spec">Collection: ${escapeHtml(order.collectionPreference)}</p>
      </div>
      ${
        others.length
          ? `<div class="print-status-others"><h3>Other orders on this device</h3><ul>${others
              .map((item) => `<li><a href="${escapeHtml(statusPageUrl(item.reference, item.token))}">${escapeHtml(item.reference)}</a></li>`)
              .join("")}</ul></div>`
          : ""
      }`;

    body.querySelector("[data-print-pay-now]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const error = body.querySelector("[data-print-pay-error]");
      button.disabled = true;
      try {
        const result = await callApi("pay", { body: { reference: order.reference, token } });
        if (result.payUrl) {
          track("begin_checkout", { currency: "GBP", value: (order.quote.totalPence || 0) / 100, items: "print_order" });
          window.location.href = result.payUrl;
          return;
        }
        render(result);
      } catch (problem) {
        error.hidden = false;
        error.dataset.state = "error";
        error.textContent = problem.message;
        button.disabled = false;
      }
    });

    if (!paidTracked && order.paidAt) {
      paidTracked = true;
      if (params.get("ref")) track("purchase", { currency: "GBP", value: (order.quote.totalPence || 0) / 100, transaction_id: order.reference });
    }
  };

  const load = async () => {
    window.clearTimeout(timer);
    try {
      const order = await callApi("status", { method: "GET", query: { ref: reference, token } });
      render(order);
      polls++;
      if (["collected", "cancelled", "expired"].includes(order.status)) return;
      const fastPoll = order.status === "awaiting_payment" && polls < 24;
      timer = window.setTimeout(load, fastPoll ? 5000 : 30000);
    } catch (error) {
      body.innerHTML = `<p class="form-status" data-state="error">${escapeHtml(error.message)}</p>
        <p>If you need help, call <a href="tel:+447337323727">07337 323727</a> and quote ${escapeHtml(reference)}.</p>`;
      if (error.status !== 404) timer = window.setTimeout(load, 30000);
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") load();
  });
  load();
}

initOrderForm();
initStatusPage();
