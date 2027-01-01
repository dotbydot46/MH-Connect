// One consistent line-icon system for all <i data-icon="..."> elements.
const iconPaths = {
  pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.5 2.1L8 9.5a16 16 0 0 0 6.5 6.5l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.7 2Z"/>',
  whatsapp: '<path d="M20.5 11.8a8.3 8.3 0 0 1-12.1 7.4L4 20.4l1.3-4.1A8.3 8.3 0 1 1 20.5 11.8Z"/><path d="M8.6 7.8c.3 3.7 3.2 6.7 6.9 7.5"/><path d="M8.6 7.8 10 6.7l2 2-1.1 1.1c.7 1.4 1.7 2.4 3.2 3.2l1.1-1.1 2 2-1.4 1.4"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/>',
  bolt: '<path d="M13 2 3 14h8l-1 8 11-13h-8l0-7Z"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5 5L3 18v3h3l6.7-6.7a4 4 0 0 0 5-5l-2.6 2.6-3-3 2.6-2.6Z"/><path d="m14 14 6 6"/><path d="m17 17 3-3 1 1-3 3"/>',
  store: '<path d="M3 9h18l-2-5H5L3 9Z"/><path d="M4 9v11h16V9"/><path d="M8 20v-6h8v6"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M8.5 13.5 7 22l5-3 5 3-1.5-8.5"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h4v6H6a2 2 0 0 1-2-2v-4Z"/><path d="M20 14h-4v6h2a2 2 0 0 0 2-2v-4Z"/><path d="M16 20c0 1-2 2-4 2"/>',
  watch: '<path d="M8 3h8l1 4H7l1-4Z"/><circle cx="12" cy="12" r="5"/><path d="M7 17h10l-1 4H8l-1-4Z"/><path d="M12 9v3l2 1"/>',
  diamond: '<path d="M6 3h12l4 6-10 12L2 9l4-6Z"/><path d="M2 9h20"/><path d="m6 3 6 18 6-18"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c1-2 5-2 6 0"/><path d="M14 10h4"/><path d="M14 14h3"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2"/><path d="M7 11h6"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 7V2"/><path d="M15 7V2"/><path d="M7 7h10v4a5 5 0 0 1-10 0V7Z"/>',
  speaker: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/>',
  crack: '<path d="M13 2 6 12h5l-1 10 8-12h-5l0-8Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  pound: '<path d="M18 19H6"/><path d="M8 12h7"/><path d="M14 5a4 4 0 0 0-6 3v11"/>',
  sparkle: '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  star: '<path d="m12 2 3 6 6.5.9-4.7 4.6 1.1 6.5L12 17l-5.8 3 1.1-6.5-4.7-4.6L9 8l3-6Z"/>',
  resize: '<path d="M8 3H3v5"/><path d="M21 8V3h-5"/><path d="M3 16v5h5"/><path d="M16 21h5v-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1"/>',
  bag: '<path d="M6 7h12l-1 14H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  tag: '<path d="M20 10 12 2H4v8l8 8 8-8Z"/><path d="M7.5 7.5h.01"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  music: '<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
  case: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 6h6"/><path d="M9 18h6"/><circle cx="16" cy="8" r="1.3"/><circle cx="13" cy="8" r="1.1"/>',
  screen: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M7 6h10"/><path d="m8 16 8-8"/><path d="m11 17 6-6"/>',
  charger: '<path d="M7 7V3"/><path d="M17 7V3"/><path d="M5 7h14v4a7 7 0 0 1-14 0V7Z"/><path d="M12 18v4"/><path d="M15 21H9"/>',
  earbuds: '<path d="M7 14a4 4 0 0 1-4-4V8a4 4 0 0 1 8 0v2a4 4 0 0 1-4 4Z"/><path d="M17 14a4 4 0 0 1-4-4V8a4 4 0 0 1 8 0v2a4 4 0 0 1-4 4Z"/><path d="M7 14v7"/><path d="M17 14v7"/><path d="M5 21h4"/><path d="M15 21h4"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/>',
  facebook: '<path d="M14 8h3V4h-3c-3 0-5 2-5 5v3H6v4h3v6h4v-6h3l1-4h-4V9c0-.6.4-1 1-1Z"/>',
  tiktok: '<path d="M14 3v12a5 5 0 1 1-5-5v4a1 1 0 1 0 1 1V3h4Z"/><path d="M14 3c0 3 2 5 6 5v4c-2.3 0-4.3-.7-6-2"/>',
  powerbank: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h3"/><path d="M8 15h8"/><path d="M16 11l-2 3h3l-2 3"/>',
  print: '<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  laminate: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/><path d="M16 18h.01"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 15-5-5L5 20"/>'
};

function renderPremiumIcons() {
  document.querySelectorAll('i[data-icon]').forEach((icon, index) => {
    const name = icon.dataset.icon;
    const path = iconPaths[name] || iconPaths.sparkle;
    const compact = Boolean(icon.closest(".top-bar, .nav-links, .bag-toggle, .site-footer, .floating-wa, .socials, .page-home main, .service-page main"));
    icon.setAttribute('aria-hidden', 'true');
    if (compact) {
      icon.innerHTML = `<svg viewBox="0 0 24 24" focusable="false" role="img"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${path}</g></svg>`;
      return;
    }
    const uid = `mh3d-${name}-${index}`;
    icon.classList.add("icon-3d");
    icon.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" role="img">
      <defs>
        <linearGradient id="${uid}-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#2a313c"/>
          <stop offset="0.55" stop-color="#14181f"/>
          <stop offset="1" stop-color="#0b0d10"/>
        </linearGradient>
        <linearGradient id="${uid}-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f0d48a"/>
          <stop offset="0.45" stop-color="#c6a15b"/>
          <stop offset="1" stop-color="#8a6a24"/>
        </linearGradient>
        <filter id="${uid}-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity="0.35"/>
        </filter>
      </defs>
      <rect x="4" y="5" width="56" height="56" rx="16" fill="#07090c" opacity="0.35"/>
      <rect x="3" y="3" width="56" height="56" rx="16" fill="url(#${uid}-tile)" filter="url(#${uid}-shadow)"/>
      <rect x="4.5" y="4.5" width="53" height="53" rx="14.5" fill="none" stroke="url(#${uid}-gold)" stroke-width="1.6"/>
      <ellipse cx="22" cy="16" rx="14" ry="6" fill="#ffffff" opacity="0.12"/>
      <g transform="translate(20 20)" fill="none" stroke="url(#${uid}-gold)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${path}</g>
    </svg>`;
  });
}
renderPremiumIcons();

const GA_MEASUREMENT_ID = "G-GKG8YE4YRN";
const ANALYTICS_CONSENT_KEY = "mh_analytics_consent";

function getAnalyticsPreference() {
  try {
    const preference = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return preference === "granted" || preference === "denied" ? preference : null;
  } catch {
    return null;
  }
}

function saveAnalyticsPreference(preference) {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, preference);
  } catch {
    // The choice still applies to the current page if browser storage is unavailable.
  }
}

function loadGoogleAnalytics() {
  // Keep third-party scripts off the page that handles uploads and private codes.
  if (window.__mhAnalyticsLoaded || document.querySelector('#track-form')) return;
  window.__mhAnalyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };

  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied"
  });
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.append(script);
}

function clearAnalyticsCookies() {
  document.cookie.split(";").forEach((cookie) => {
    const name = cookie.split("=")[0].trim();
    if (!name.startsWith("_ga")) return;
    document.cookie = `${name}=; Max-Age=0; path=/`;
    document.cookie = `${name}=; Max-Age=0; path=/; domain=${window.location.hostname}`;
    document.cookie = `${name}=; Max-Age=0; path=/; domain=.${window.location.hostname}`;
  });
}

function createAnalyticsConsentBanner() {
  let banner = document.querySelector("[data-analytics-consent]");
  if (banner) return banner;

  banner = document.createElement("section");
  banner.className = "analytics-consent";
  banner.dataset.analyticsConsent = "";
  banner.hidden = true;
  banner.setAttribute("role", "dialog");
  banner.setAttribute("aria-modal", "false");
  banner.setAttribute("aria-labelledby", "analytics-consent-title");
  banner.setAttribute("aria-describedby", "analytics-consent-description");
  banner.innerHTML = `
    <div class="analytics-consent__copy">
      <p class="eyebrow">Privacy choice</p>
      <h2 id="analytics-consent-title">Help us improve the website</h2>
      <p id="analytics-consent-description">With your permission, Google Analytics helps us understand visits and which contact options people use. We do not use it for personalised advertising.</p>
    </div>
    <div class="analytics-consent__actions">
      <button class="btn btn-gold" type="button" data-analytics-accept>Allow analytics</button>
      <button class="btn btn-outline" type="button" data-analytics-decline>Decline analytics</button>
      <a href="privacy.html#analytics">Read privacy notice</a>
    </div>`;
  document.body.append(banner);

  banner.querySelector("[data-analytics-accept]").addEventListener("click", () => {
    saveAnalyticsPreference("granted");
    loadGoogleAnalytics();
    banner.hidden = true;
  });

  banner.querySelector("[data-analytics-decline]").addEventListener("click", () => {
    saveAnalyticsPreference("denied");
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { analytics_storage: "denied" });
    }
    clearAnalyticsCookies();
    banner.hidden = true;
  });

  return banner;
}

function showAnalyticsConsentBanner({ focusAccept = false } = {}) {
  const banner = createAnalyticsConsentBanner();
  banner.hidden = false;
  if (focusAccept) {
    banner.querySelector("[data-analytics-accept]")?.focus({ preventScroll: true });
  }
}

function addAnalyticsSettingsControl() {
  const footerBottom = document.querySelector(".footer-bottom");
  if (!footerBottom || footerBottom.querySelector("[data-analytics-settings]")) return;

  const button = document.createElement("button");
  button.className = "analytics-settings-button";
  button.type = "button";
  button.dataset.analyticsSettings = "";
  button.textContent = "Privacy choices";
  footerBottom.append(button);
}

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-analytics-settings]")) return;
  event.preventDefault();
  showAnalyticsConsentBanner({ focusAccept: true });
});

addAnalyticsSettingsControl();
if (getAnalyticsPreference() === "granted") {
  loadGoogleAnalytics();
} else if (getAnalyticsPreference() === null) {
  showAnalyticsConsentBanner();
}

const WHATSAPP_NUMBER = "447337323727";
const SHOP_PHONE_DISPLAY = "07337 323727";
const SHOP_PHONE_TEL = "+447337323727";
const SHOP_EMAIL = "info@mhconnect.uk";
const MIN_FORM_READY_MS = 2000;
const MIN_FORM_FILL_MS = 600;
const ENQUIRY_COOLDOWN_MS = 12000;
const ENQUIRY_COOLDOWN_KEY = "mh_enquiry_cooldown_until";
const FIELD_LIMITS = {
  name: 80,
  phone: 30,
  email: 120,
  model: 80,
  device: 80,
  item: 80,
  issue: 80,
  service: 80,
  quantity: 40,
  warranty_id: 40,
  preference: 120,
  contact_method: 40,
  message: 2000
};

// Private Google Apps Script endpoint for the MH Connect lead tracker.
const LEAD_CAPTURE_ENDPOINT = "https://script.google.com/macros/s/AKfycbwMKv28QJQCA-6jUWLcPS73Apn-LGvD1Eob5TTqXtqPVy3i2tgDwWAb_9n2Ol0aWH1w/exec";
const REPAIR_LEAD_ENDPOINT = "https://mhconnect.app.n8n.cloud/webhook/repair-lead-capture";

const menuToggle = document.querySelector("[data-menu-toggle]");
const navLinks = document.querySelector("[data-nav-links]");
const header = document.querySelector("[data-header]");
const yearElement = document.querySelector("[data-year]");
const fillButtons = document.querySelectorAll("[data-fill-form]");
const whatsappForms = document.querySelectorAll("[data-whatsapp-form]");
const lightbox = document.querySelector("[data-lightbox]");
const lightboxImage = document.querySelector("[data-lightbox-image]");
const lightboxCaption = document.querySelector("[data-lightbox-caption]");
const lightboxClose = document.querySelector("[data-lightbox-close]");
const lightboxButtons = document.querySelectorAll("[data-lightbox-src]");
const navAnchors = document.querySelectorAll(".nav-links a[href^='#']");
const sections = [...document.querySelectorAll("main section[id], footer[id]")];

document.querySelector(".nav-links a.active")?.setAttribute("aria-current", "page");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

// Keep the skip link on the requested URL when the 404 page uses a root base URL.
const errorMain = document.querySelector(".error-page");
if (errorMain) {
  document.querySelector(".skip-link")?.addEventListener("click", event => {
    event.preventDefault();
    errorMain.focus();
  });
}

const servicesMenu = document.querySelector(".more-services");
document.addEventListener("click", event => {
  if (servicesMenu?.open && !servicesMenu.contains(event.target)) servicesMenu.open = false;
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (servicesMenu?.open) {
    servicesMenu.open = false;
    servicesMenu.querySelector("summary").focus();
  } else if (navLinks?.classList.contains("is-open")) {
    closeMenu();
    menuToggle.focus();
  }
});

const closeMenu = () => {
  if (servicesMenu) servicesMenu.open = false;
  if (!menuToggle || !navLinks) return;
  const label = menuToggle.querySelector(".sr-only");
  menuToggle.setAttribute("aria-expanded", "false");
  navLinks.classList.remove("is-open");
  document.body.classList.remove("menu-open");
  if (label) label.textContent = "Open menu";
};

if (menuToggle && navLinks) {
  const label = menuToggle.querySelector(".sr-only");
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    if (isOpen) {
      closeMenu();
      return;
    }
    menuToggle.setAttribute("aria-expanded", "true");
    navLinks.classList.add("is-open");
    document.body.classList.add("menu-open");
    if (label) label.textContent = "Close menu";
  });

  navLinks.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
}

const updateScrollState = () => {
  if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  document.body.classList.toggle("show-floating", window.scrollY > 520);

  let current = "home";
  const offset = window.innerHeight * 0.35;
  for (const section of sections) {
    const rect = section.getBoundingClientRect();
    if (rect.top <= offset && rect.bottom >= offset) {
      current = section.id;
      break;
    }
  }

  navAnchors.forEach((anchor) => {
    const href = anchor.getAttribute("href").replace("#", "");
    anchor.classList.toggle("active", href === current);
  });
};

window.addEventListener("scroll", updateScrollState, { passive: true });
window.addEventListener("resize", updateScrollState);
updateScrollState();

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
    closeLightbox();
  }
});

// Smooth pre-fill buttons for repair/jewellery/contact enquiry flows.
fillButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const form = document.querySelector(button.dataset.fillForm);
    if (!form) return;

    const field = form.elements.namedItem(button.dataset.field);
    const value = button.dataset.value || "";

    if (field) {
      if (field.tagName === "SELECT" && value) {
        const hasOption = [...field.options].some((option) => option.value === value);
        if (!hasOption) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = value;
          field.append(option);
        }
      }
      field.value = value;
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }

    form.scrollIntoView({ behavior: "smooth", block: "center" });
    const firstInput = form.querySelector("input, select, textarea");
    if (firstInput) setTimeout(() => firstInput.focus({ preventScroll: true }), 600);
  });
});

const fieldLabels = {
  name: "Name",
  phone: "Phone",
  model: "Phone model",
  device: "Device / item",
  issue: "Issue",
  service: "Service",
  item: "Item",
  quantity: "Quantity",
  warranty_id: "Warranty reference",
  preference: "Style / colour preference",
  contact_method: "Preferred contact method",
  email: "Email",
  message: "Message"
};

function makeEnquiryReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `MHC-${date}-${random}`;
}

function enquiryStatusElement(form) {
  let status = form.querySelector("[data-form-status], [data-repair-status]");
  if (!status) {
    status = document.createElement("p");
    status.className = "form-status";
    status.dataset.formStatus = "";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    form.querySelector('button[type="submit"]')?.insertAdjacentElement("afterend", status);
  }
  return status;
}

function fallbackActionsElement(form) {
  let fallback = form.querySelector("[data-form-fallback]");
  if (!fallback) {
    fallback = document.createElement("div");
    fallback.className = "form-fallback";
    fallback.dataset.formFallback = "";
    fallback.hidden = true;
    enquiryStatusElement(form).insertAdjacentElement("afterend", fallback);
  }
  return fallback;
}

function showEnquiryStatus(form, reference, message, state = "success") {
  const status = enquiryStatusElement(form);
  status.hidden = false;
  status.dataset.state = state;
  status.setAttribute("aria-live", state === "error" || state === "warning" ? "assertive" : "polite");
  if (message) {
    status.innerHTML = message;
  } else {
    status.textContent = `Enquiry ${reference} is ready. Use the WhatsApp, phone or email options if you still need to send it.`;
  }
}

function hideEnquiryFallback(form) {
  const fallback = form.querySelector("[data-form-fallback]");
  if (fallback) fallback.hidden = true;
}

function showEnquiryFallback(form, options = {}) {
  const fallback = fallbackActionsElement(form);
  const whatsappUrl = options.whatsappUrl || `https://wa.me/${WHATSAPP_NUMBER}`;
  const mailtoUrl = options.mailtoUrl || `mailto:${SHOP_EMAIL}`;
  const intro = options.intro || "If you still need to send this enquiry, use one of these options:";
  fallback.hidden = false;
  fallback.innerHTML = `
    <p>${escapeHtml(intro)}</p>
    <div class="form-fallback__actions">
      <a class="btn btn-outline" href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener">Open WhatsApp</a>
      <a class="btn btn-outline" href="tel:${SHOP_PHONE_TEL}">Call ${SHOP_PHONE_DISPLAY}</a>
      <a class="btn btn-outline" href="${escapeHtml(mailtoUrl)}">Email ${SHOP_EMAIL}</a>
    </div>`;
}

function isPlausiblePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

function isPlausibleEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cooldownRemainingMs() {
  try {
    return Math.max(0, Number(window.sessionStorage.getItem(ENQUIRY_COOLDOWN_KEY) || 0) - Date.now());
  } catch {
    return 0;
  }
}

function startEnquiryCooldown() {
  try {
    window.sessionStorage.setItem(ENQUIRY_COOLDOWN_KEY, String(Date.now() + ENQUIRY_COOLDOWN_MS));
  } catch {
    // Cooldown still applies through the in-memory submit lock on this page.
  }
}

function armEnquiryForm(form) {
  if (!form || form.dataset.enquiryArmed === "true") return;
  form.dataset.enquiryArmed = "true";
  form.dataset.formReadyAt = String(Date.now());

  const markStarted = () => {
    if (!form.dataset.formStartedAt) form.dataset.formStartedAt = String(Date.now());
    trackFormStart(form);
  };
  form.addEventListener("focusin", markStarted);
  form.addEventListener("input", markStarted);
  form.addEventListener("change", markStarted);

  form.querySelectorAll("input, textarea").forEach((field) => {
    const limit = FIELD_LIMITS[field.name];
    if (limit && !field.maxLength) field.maxLength = limit;
  });
}

function enquiryGuardMessage(form) {
  if (String(form.elements.website?.value || "").trim()) return "honeypot";
  if (form.dataset.submitting === "true") return "This enquiry is already being sent.";

  const now = Date.now();
  const readyAt = Number(form.dataset.formReadyAt || 0);
  const startedAt = Number(form.dataset.formStartedAt || 0);
  if (!readyAt || now - readyAt < MIN_FORM_READY_MS || !startedAt || now - startedAt < MIN_FORM_FILL_MS) {
    return "Please wait a moment, check your details, then send the enquiry again.";
  }

  if (cooldownRemainingMs() > 0) {
    return "Please wait a few seconds before sending another enquiry.";
  }
  return "";
}

function validateEnquiryDetails(details, options = {}) {
  const name = String(details.name || "").trim();
  if (name.length < 2 || name.length > FIELD_LIMITS.name || !/[A-Za-z\u00C0-\u024F]/.test(name) || /https?:|www\./i.test(name)) {
    return "Please enter your name.";
  }
  if (options.requirePhone && !isPlausiblePhone(details.phone)) {
    return "Please enter a phone number MH Connect can use, including the area code.";
  }
  if (details.phone && !isPlausiblePhone(details.phone)) {
    return "Please enter a phone number MH Connect can use, including the area code.";
  }
  if (details.email && (details.email.length > FIELD_LIMITS.email || !isPlausibleEmail(details.email))) {
    return "Please enter a valid email address.";
  }
  if (options.requireEmail && !isPlausibleEmail(details.email)) {
    return "Please enter a valid email address.";
  }

  const message = String(details.message || "");
  if (options.requireMessage && message.trim().length < 8) {
    return "Please add a few more details so MH Connect can help.";
  }
  if (message.length > FIELD_LIMITS.message) {
    return "Please shorten your message and try again.";
  }
  if ((message.match(/https?:\/\//gi) || []).length > 3) {
    return "Please remove extra links from your message and try again.";
  }
  return "";
}

function setFormBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  form.dataset.submitting = busy ? "true" : "false";
  if (button) button.disabled = busy;
  if (busy) form.setAttribute("aria-busy", "true");
  else form.removeAttribute("aria-busy");
}

function openExternalHandoff(url) {
  let popup = null;
  try {
    popup = window.open(url, "_blank");
  } catch {
    popup = null;
  }
  if (!popup || popup.closed) return false;
  try {
    popup.opener = null;
  } catch {
    // Some browsers block access to the opened window after navigation.
  }
  return true;
}

function enquiryMailto(reference, lines) {
  return `mailto:${SHOP_EMAIL}?subject=${encodeURIComponent(`MH Connect enquiry ${reference}`)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

function leadCaptureSummary(capture) {
  if (capture?.confirmed) return "MH Connect has received the enquiry record.";
  if (capture?.sent) return "The details were sent to MH Connect, but this page cannot confirm the lead-sheet update.";
  return "The lead tracker could not be reached from this page.";
}

function buildEnquiryLines(title, reference, details) {
  const lines = [
    "Hi MH Connect, I would like to make an enquiry.",
    "",
    `Reference: ${reference}`,
    `Enquiry type: ${title}`
  ];
  for (const [key, value] of Object.entries(details)) {
    lines.push(`${fieldLabels[key] || key}: ${value}`);
  }
  lines.push("", "Please confirm the likely price, availability and next step. I can send photos if that helps.");
  return lines;
}

function collectFormDetails(formData) {
  const details = {};
  for (const [key, value] of formData.entries()) {
    const cleaned = String(value).trim();
    if (cleaned) details[key] = cleaned;
  }
  return details;
}

function leadDetailsForSheet(details) {
  const copy = { ...details };
  const extras = [copy.phone, copy.email].filter(Boolean);
  if (extras.length) {
    // The live lead sheet stores contact method, so keep the number or email visible
    // even before the Apps Script collector is redeployed.
    copy.contact_method = [copy.contact_method, ...extras].filter(Boolean).join(" · ");
  }
  return copy;
}

function syncContactFormMethod(form) {
  const method = String(form.elements.contact_method?.value || "WhatsApp");
  const phoneField = form.querySelector("[data-contact-detail='phone']");
  const emailField = form.querySelector("[data-contact-detail='email']");
  const phoneInput = form.elements.phone;
  const emailInput = form.elements.email;
  const intro = form.querySelector("[data-contact-intro]");
  const submitLabel = form.querySelector("[data-contact-submit-label]");
  const submitIcon = form.querySelector("[data-contact-submit] i[data-icon]");
  const privacyText = form.querySelector("[data-contact-privacy-text]");
  const wantsPhone = method === "Phone call";
  const wantsEmail = method === "Email";

  if (phoneField) phoneField.hidden = !wantsPhone;
  if (emailField) emailField.hidden = !wantsEmail;
  if (phoneInput) {
    phoneInput.required = wantsPhone;
    phoneInput.disabled = !wantsPhone;
    if (!wantsPhone) phoneInput.value = "";
  }
  if (emailInput) {
    emailInput.required = wantsEmail;
    emailInput.disabled = !wantsEmail;
    if (!wantsEmail) emailInput.value = "";
  }

  if (method === "Phone call") {
    if (intro) intro.textContent = "Add your details and phone number. We create an enquiry reference and ask the shop to call you back.";
    if (submitLabel) submitLabel.textContent = "Request a phone call";
    if (submitIcon) submitIcon.dataset.icon = "phone";
    if (privacyText) privacyText.innerHTML = 'Submitting creates a private MH Connect enquiry record so we can call you. <a href="privacy.html">Privacy notice</a>.';
  } else if (method === "Email") {
    if (intro) intro.textContent = "Add your details and email address. We create an enquiry reference and open a ready-to-send email.";
    if (submitLabel) submitLabel.textContent = "Send by email";
    if (submitIcon) submitIcon.dataset.icon = "mail";
    if (privacyText) privacyText.innerHTML = 'Submitting creates a private MH Connect enquiry record and opens your email app. <a href="privacy.html">Privacy notice</a>.';
  } else {
    if (intro) intro.textContent = "Add the details once. We create an enquiry reference and open a ready-to-send WhatsApp message.";
    if (submitLabel) submitLabel.textContent = "Send on WhatsApp";
    if (submitIcon) submitIcon.dataset.icon = "whatsapp";
    if (privacyText) privacyText.innerHTML = 'Submitting creates a private MH Connect enquiry record and opens WhatsApp. <a href="privacy.html">Privacy notice</a>.';
  }

  renderPremiumIcons();
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function captureEnquiryRecord(payload) {
  if (!LEAD_CAPTURE_ENDPOINT) return { sent: false, confirmed: false, skipped: true };

  const body = JSON.stringify(payload);
  const headers = { "Content-Type": "text/plain;charset=UTF-8" };

  try {
    // A readable CORS response is used when the live Apps Script deployment allows it.
    const response = await fetchWithTimeout(LEAD_CAPTURE_ENDPOINT, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers,
      body
    }, 12000);

    if (response.ok) {
      try {
        const data = await response.json();
        if (data && data.ok) {
          return { sent: true, confirmed: true, duplicate: Boolean(data.duplicate) };
        }
        return { sent: true, confirmed: false, rejected: true };
      } catch {
        return { sent: true, confirmed: false };
      }
    }
  } catch {
    // Google Apps Script often hides the POST body behind a redirect, so the
    // current live collector still needs the no-cors path below.
  }

  try {
    await fetchWithTimeout(LEAD_CAPTURE_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      headers,
      body
    }, 12000);
    // Repeating the same MHC reference is safe: the collector ignores duplicates.
    return { sent: true, confirmed: false, opaque: true };
  } catch {
    return { sent: false, confirmed: false };
  }
}

function getLeadSourcePage() {
  const path = window.location.pathname || "/";
  if (path === "/" || path.startsWith("/MH-Connect/")) return path;
  return `/MH-Connect${path.startsWith("/") ? path : `/${path}`}`;
}

document.querySelectorAll("[data-whatsapp-form], [data-contact-form], [data-repair-form]").forEach(armEnquiryForm);

function buildLeadPayload(form, title, reference, details) {
  return {
    reference,
    createdAt: new Date().toISOString(),
    enquiryType: title,
    page: getLeadSourcePage(),
    details,
    formStartedAt: Number(form.dataset.formStartedAt || form.dataset.formReadyAt || Date.now()),
    submittedAt: Date.now()
  };
}

function repairHandoffLines(reference, values) {
  return [
    "Hi MH Connect, I would like to make a repair enquiry.",
    "",
    `Reference: ${reference}`,
    "Enquiry type: Phone repair enquiry",
    `Name: ${values.name}`,
    `Phone: ${values.phone}`,
    values.email ? `Email: ${values.email}` : "",
    `Phone model: ${values.model}`,
    `Issue: ${values.issue}`,
    `Repair preference: ${values.preference}`,
    `Message: ${values.message}`,
    "",
    "Please confirm the likely price, availability and next step. I can send photos if that helps."
  ].filter((line, index, lines) => line || lines[index - 1] !== "");
}

// Repair enquiries use a confirmed n8n response rather than the WhatsApp flow.
document.querySelectorAll("[data-repair-form]").forEach((form) => {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const value = (key) => String(data.get(key) || "").trim();
    const guard = enquiryGuardMessage(form);
    if (guard === "honeypot") return;
    if (guard) {
      showEnquiryStatus(form, "", escapeHtml(guard), "warning");
      hideEnquiryFallback(form);
      return;
    }

    const details = {
      name: value("name"),
      phone: value("phone"),
      email: value("email"),
      model: [value("brand"), value("model") === "other" ? value("otherModel") : value("model")].join(" "),
      issue: value("issue"),
      preference: value("preference"),
      message: value("message")
    };
    const validationError = validateEnquiryDetails(details, { requirePhone: true, requireMessage: true });
    if (validationError) {
      showEnquiryStatus(form, "", escapeHtml(validationError), "error");
      hideEnquiryFallback(form);
      return;
    }

    const reference = makeEnquiryReference();
    const deskData = { ...details };
    if (value("visit")) details.message += "\nRequested visit (subject to confirmation): " + value("visit");
    const lines = repairHandoffLines(reference, details);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    const mailtoUrl = enquiryMailto(reference, lines);

    // URL-encoded fields are parsed into n8n's body without a CORS preflight.
    // Extra reference fields stay backward compatible; the message also carries
    // the MHC reference so existing workflows still see it.
    const payload = new URLSearchParams({
      customer_name: details.name,
      phone_number: details.phone,
      email: details.email,
      device_model: details.model,
      preferred_date: value("visit"),
      repair_issue: details.issue,
      message: `Reference: ${reference}\n\n${details.message}\n\nRepair preference: ${details.preference}`,
      source: "website",
      reference,
      enquiry_reference: reference
    });

    setFormBusy(form, true);
    showEnquiryStatus(form, reference, "Sending your repair enquiry…", "pending");
    hideEnquiryFallback(form);

    try {
      const workflow = fetchWithTimeout(REPAIR_LEAD_ENDPOINT, {
        method: "POST", body: payload
      }, 20000).then(reply => {
        if (!reply.ok) throw Error("Workflow unavailable");
      });
      const channels = [workflow];
      if (form.recordBooking) channels.push(form.recordBooking(deskData, reference, value("visit")));
      // Each channel receives the same public reference. A request is not a confirmed appointment.
      const acknowledgements = await Promise.allSettled(channels);
      if (!acknowledgements.some(reply => reply.status === 'fulfilled')) throw Error('Enquiry unavailable');
      showEnquiryStatus(
        form,
        reference,
        `Thank you — repair enquiry ${escapeHtml(reference)} has been sent. MH Connect will contact you about the next step.`,
        "success"
      );
      showEnquiryFallback(form, {
        whatsappUrl,
        mailtoUrl,
        intro: "You can also send photos or follow up using WhatsApp, phone or email:"
      });
      form.reset();
      armEnquiryForm(form);
      form.dataset.formReadyAt = String(Date.now());
      startEnquiryCooldown();
      trackGenerateLead(form, { enquiry_type: "Phone repair enquiry", contact_method: "repair_form" });
    } catch {
      showEnquiryStatus(
        form,
        reference,
        `We couldn’t confirm that repair enquiry ${escapeHtml(reference)} was sent. Your details are still here. Please try again, or use WhatsApp, phone or email below.`,
        "error"
      );
      showEnquiryFallback(form, { whatsappUrl, mailtoUrl });
    } finally {
      setFormBusy(form, false);
    }
  });
});

whatsappForms.forEach((form) => {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const guard = enquiryGuardMessage(form);
    if (guard === "honeypot") return;
    if (guard) {
      showEnquiryStatus(form, "", escapeHtml(guard), "warning");
      hideEnquiryFallback(form);
      return;
    }
    formData.delete("website");

    const title = form.dataset.formTitle || "General enquiry";
    const details = collectFormDetails(formData);
    const validationError = validateEnquiryDetails(details, {
      requireMessage: Boolean(form.elements.message?.required)
    });
    if (validationError) {
      showEnquiryStatus(form, "", escapeHtml(validationError), "error");
      hideEnquiryFallback(form);
      return;
    }

    const reference = makeEnquiryReference();
    const lines = buildEnquiryLines(title, reference, details);
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    const mailtoUrl = enquiryMailto(reference, lines);

    setFormBusy(form, true);
    showEnquiryStatus(form, reference, `Preparing enquiry ${escapeHtml(reference)}…`, "pending");
    hideEnquiryFallback(form);

    // Open WhatsApp during the submit gesture so a later network wait cannot trigger a blocker.
    const opened = openExternalHandoff(url);
    const capture = await captureEnquiryRecord(buildLeadPayload(form, title, reference, details));
    const captureNote = leadCaptureSummary(capture);

    if (opened && capture.sent) {
      showEnquiryStatus(
        form,
        reference,
        `Enquiry ${escapeHtml(reference)} is ready and WhatsApp opened with the details. Please send the prepared message. ${escapeHtml(captureNote)}`,
        capture.confirmed ? "success" : "warning"
      );
    } else if (opened) {
      showEnquiryStatus(
        form,
        reference,
        `WhatsApp opened with enquiry ${escapeHtml(reference)}, but the lead tracker could not be reached. Please send the WhatsApp message, or use phone or email below.`,
        "warning"
      );
    } else {
      showEnquiryStatus(
        form,
        reference,
        `Enquiry ${escapeHtml(reference)} is ready, but WhatsApp did not open. ${escapeHtml(captureNote)} Use WhatsApp, phone or email below to send the details.`,
        "warning"
      );
    }

    showEnquiryFallback(form, { whatsappUrl: url, mailtoUrl });
    if (opened || capture.sent) startEnquiryCooldown();
    setFormBusy(form, false);
    mhTrack("click_whatsapp", {
      enquiry_type: title,
      form_id: form.id,
      contact_method: "whatsapp_form"
    });
    trackGenerateLead(form, { enquiry_type: title, contact_method: "whatsapp_form" });
  });
});

document.querySelectorAll("[data-contact-form]").forEach((form) => {
  const methodSelect = form.elements.contact_method;
  syncContactFormMethod(form);
  methodSelect?.addEventListener("change", () => syncContactFormMethod(form));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    syncContactFormMethod(form);
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const guard = enquiryGuardMessage(form);
    if (guard === "honeypot") return;
    if (guard) {
      showEnquiryStatus(form, "", escapeHtml(guard), "warning");
      hideEnquiryFallback(form);
      return;
    }
    formData.delete("website");

    const method = String(formData.get("contact_method") || "WhatsApp");
    const phone = String(formData.get("phone") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phoneInput = form.elements.phone;
    const emailInput = form.elements.email;
    const details = collectFormDetails(formData);
    const validationError = validateEnquiryDetails(details, {
      requirePhone: method === "Phone call",
      requireEmail: method === "Email"
    });

    if (method === "Phone call" && !isPlausiblePhone(phone)) {
      phoneInput?.setCustomValidity("Enter a phone number MH Connect can call, including the area code.");
      phoneInput?.reportValidity();
      phoneInput?.setCustomValidity("");
      return;
    }
    if (method === "Email" && emailInput && !emailInput.checkValidity()) {
      emailInput.reportValidity();
      return;
    }
    if (validationError) {
      showEnquiryStatus(form, "", escapeHtml(validationError), "error");
      hideEnquiryFallback(form);
      return;
    }

    const title = form.dataset.formTitle || "General enquiry";
    const reference = makeEnquiryReference();
    const lines = buildEnquiryLines(title, reference, details);
    const mailtoUrl = enquiryMailto(reference, lines);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    const leadPayload = buildLeadPayload(form, title, reference, leadDetailsForSheet(details));

    setFormBusy(form, true);
    showEnquiryStatus(form, reference, `Preparing enquiry ${escapeHtml(reference)}…`, "pending");
    hideEnquiryFallback(form);

    if (method === "Phone call") {
      const capture = await captureEnquiryRecord(leadPayload);
      const captureNote = leadCaptureSummary(capture);
      if (capture.sent) {
        showEnquiryStatus(
          form,
          reference,
          `Enquiry ${escapeHtml(reference)} was sent. MH Connect will call you on ${escapeHtml(phone)}. ${escapeHtml(captureNote)}`,
          capture.confirmed ? "success" : "warning"
        );
      } else {
        showEnquiryStatus(
          form,
          reference,
          `Enquiry ${escapeHtml(reference)} could not be saved. Please call, WhatsApp or email the shop and quote this reference.`,
          "error"
        );
      }
      showEnquiryFallback(form, { whatsappUrl, mailtoUrl });
      if (capture.sent) startEnquiryCooldown();
      setFormBusy(form, false);
      if (capture.sent) {
        trackGenerateLead(form, { enquiry_type: title, contact_method: "phone_form" });
      }
      return;
    }

    if (method === "Email") {
      const mailLink = document.createElement("a");
      mailLink.href = mailtoUrl;
      mailLink.rel = "noopener";
      mailLink.click();
      const capture = await captureEnquiryRecord(leadPayload);
      const captureNote = leadCaptureSummary(capture);
      showEnquiryStatus(
        form,
        reference,
        `Enquiry ${escapeHtml(reference)} is ready. If your email app did not open, use the email, WhatsApp or phone options below. ${escapeHtml(captureNote)}`,
        capture.sent ? (capture.confirmed ? "success" : "warning") : "error"
      );
      showEnquiryFallback(form, { whatsappUrl, mailtoUrl });
      if (capture.sent) startEnquiryCooldown();
      setFormBusy(form, false);
      mhTrack("click_email", {
        enquiry_type: title,
        form_id: form.id,
        contact_method: "email_form"
      });
      trackGenerateLead(form, { enquiry_type: title, contact_method: "email_form" });
      return;
    }

    const opened = openExternalHandoff(whatsappUrl);
    const capture = await captureEnquiryRecord(leadPayload);
    const captureNote = leadCaptureSummary(capture);

    if (opened && capture.sent) {
      showEnquiryStatus(
        form,
        reference,
        `Enquiry ${escapeHtml(reference)} is ready and WhatsApp opened with the details. Please send the prepared message. ${escapeHtml(captureNote)}`,
        capture.confirmed ? "success" : "warning"
      );
    } else if (opened) {
      showEnquiryStatus(
        form,
        reference,
        `WhatsApp opened with enquiry ${escapeHtml(reference)}, but the lead tracker could not be reached. Please send the WhatsApp message, or use phone or email below.`,
        "warning"
      );
    } else {
      showEnquiryStatus(
        form,
        reference,
        `Enquiry ${escapeHtml(reference)} is ready, but WhatsApp did not open. ${escapeHtml(captureNote)} Use WhatsApp, phone or email below to send the details.`,
        "warning"
      );
    }

    showEnquiryFallback(form, { whatsappUrl, mailtoUrl });
    if (opened || capture.sent) startEnquiryCooldown();
    setFormBusy(form, false);
    mhTrack("click_whatsapp", {
      enquiry_type: title,
      form_id: form.id,
      contact_method: "whatsapp_form"
    });
    trackGenerateLead(form, { enquiry_type: title, contact_method: "whatsapp_form" });
  });
});

// Gallery lightbox
function openLightbox(src, caption, altText) {
  if (!lightbox || !lightboxImage || !lightboxCaption) return;
  lightboxImage.src = src;
  lightboxImage.alt = altText || caption || "MH Connect gallery image";
  lightboxCaption.textContent = caption || "";
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  if (lightboxClose) lightboxClose.focus();
}

function closeLightbox() {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  document.body.style.overflow = "";
  if (lightboxImage) lightboxImage.src = "";
}

lightboxButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const img = button.querySelector("img");
    openLightbox(button.dataset.lightboxSrc, button.dataset.lightboxCaption, img ? img.alt : "");
  });
});

if (lightbox) {
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
}
if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);

// Reveal animation with fallback.
document.documentElement.classList.add("has-reveal");
const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");

function bindTilt(element, intensity = 10) {
  if (!element || reduceMotion.matches || !finePointer.matches) return;
  element.addEventListener("pointermove", (event) => {
    const rect = element.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * intensity;
    const rotateX = (0.5 - y) * intensity;
    element.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
    element.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
  });
  element.addEventListener("pointerleave", () => {
    element.style.setProperty("--tilt-x", "0deg");
    element.style.setProperty("--tilt-y", "0deg");
  });
}

bindTilt(document.querySelector("[data-hero-stage]"), 12);
document.querySelectorAll(".next-card, .home-service-card, .repair-select").forEach((card) => bindTilt(card, 7));


// MH Connect launch-ready utilities: contact tracking, open status and lazy map.
function mhTrack(eventName, params = {}) {
  if (getAnalyticsPreference() !== "granted" || typeof window.gtag !== "function") return;

  const payload = {
    event_category: "mh_connect",
    page_path: window.location.pathname,
    ...params
  };

  window.gtag("event", eventName, payload);
}

function trackFormStart(form) {
  if (!form || form.dataset.formStartTracked === "true") return;
  form.dataset.formStartTracked = "true";
  mhTrack("form_start", {
    form_id: form.id || form.dataset.formTitle || "enquiry_form",
    enquiry_type: form.dataset.formTitle || "General enquiry"
  });
}

function trackGenerateLead(form, extra = {}) {
  mhTrack("generate_lead", {
    enquiry_type: extra.enquiry_type || form?.dataset.formTitle || "General enquiry",
    form_id: form?.id || "",
    contact_method: extra.contact_method || "form"
  });
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link) return;

  const href = link.getAttribute("href") || "";
  const location = link.dataset.location || link.closest("section")?.id || "site";
  let eventName = link.dataset.track || "";

  // Contact destinations take precedence over legacy data-track aliases.
  if (/^tel:/i.test(href)) eventName = "click_phone";
  else if (/^mailto:/i.test(href)) eventName = "click_email";
  else if (/^https?:\/\/(?:wa\.me|api\.whatsapp\.com)\//i.test(href)) eventName = "click_whatsapp";
  else if (!eventName && href.includes("google.com/maps")) eventName = "click_directions";

  if (eventName) {
    mhTrack(eventName, {
      cta_location: location,
      link_text: link.textContent.trim().replace(/\s+/g, " ").slice(0, 80)
    });
  }
});

document.querySelectorAll("[data-map-load]").forEach((button) => {
  button.addEventListener("click", () => {
    const shell = button.closest("[data-map-shell]");
    const frame = shell ? shell.querySelector("[data-map-frame]") : null;
    const src = button.dataset.mapSrc;
    if (frame && src && !frame.src) frame.src = src;
    if (shell) shell.classList.add("is-loaded");
    mhTrack("map_load", { cta_location: "contact_map" });
  });
});

const mhLondonClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London", weekday: "short", year: "numeric",
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});

function mhHoursAt(date) {
  const p = Object.fromEntries(mhLondonClock.formatToParts(date).map(part => [part.type, part.value]));
  const key = `${p.year}-${p.month}-${p.day}`;
  const closed = p.weekday === "Sun";
  return { key, minutes: Number(p.hour) * 60 + Number(p.minute), closed, open: 540, close: 1170 };
}

function updateOpenStatus(now = new Date()) {
  const today = mhHoursAt(now);
  const isOpen = !today.closed && today.minutes >= today.open && today.minutes < today.close;
  const beforeOpening = !today.closed && today.minutes < today.open;
  let daysAhead = 0;
  let next = today;
  if (!beforeOpening && !isOpen) {
    do {
      daysAhead++;
      next = mhHoursAt(new Date(Date.parse(today.key + "T12:00:00Z") + daysAhead * 86400000));
    } while (next.closed);
  }
  const nextDay = daysAhead === 0 ? "today" : daysAhead === 1 ? "tomorrow" : new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long" }).format(new Date(Date.parse(next.key + "T12:00:00Z")));
  const status = isOpen
    ? "Open now • Closes 7:30 PM"
    : `Closed now • Opens ${nextDay} 9:00 AM`;

  document.querySelectorAll("[data-open-status]").forEach(target => {
    target.textContent = status;
    target.classList.toggle("is-open", isOpen);
  });
}
updateOpenStatus();
setInterval(updateOpenStatus, 60000);

document.querySelectorAll("[data-shop-phone]").forEach((target) => {
  target.textContent = SHOP_PHONE_DISPLAY;
});

// Customers choose when to change the featured service. The first slide works without JS.
function setupServiceGallery(hero) {
  const copy = hero.querySelector('.feature-copy');
  const controls = hero.querySelector('.feature-controls');
  if (!copy || !controls) return;
  const images = hero.querySelectorAll('.feature-photo');
  const buttons = copy.querySelectorAll('.launch-buttons a');
  const heading = copy.querySelector('h1');
  const description = copy.querySelector('p');
  const inShop = document.body.classList.contains('page-shop');
  const url = key => (inShop ? '' : 'shop.html') + '#' + key;
  const services = [
    [heading.firstChild.textContent,heading.querySelector('span').textContent,description.textContent,
      buttons[0].textContent.trim(),buttons[0].getAttribute('href'),buttons[1].textContent.trim(),buttons[1].getAttribute('href')],
    ['Everyday tech.','Here in store.','Find a case that fits, a faster charger or your next pair of headphones. Check availability before you visit.',
      'Shop products',url('products'),'Accessories','accessories.html'],
    ['Local printing.','Easy pick-up.','Check the cost of your document before you visit. We also print photos, make copies and laminate in store.',
      'Calculate price',url('print'),'Print services','printing.html'],
    ['New battery.','Fresh strap.','Bring your watch to our Addiscombe counter for a new battery, a strap adjustment or a closer look at the fault.',
      'Watch services','watches-jewellery.html','Visit us','contact.html']
  ];
  if (images.length !== services.length) return;
  let current=0;
  function moveBy(step) {
    current=(current+step+services.length)%services.length;
    const [title,accent,body,action,href,other,more]=services[current];
    heading.firstChild.textContent=title;
    heading.querySelector('span').textContent=accent;
    description.textContent=body;
    for(const [i,[label,to]] of [[action,href],[other,more]].entries()){
      buttons[i].querySelector('span').textContent=label;
      buttons[i].setAttribute('href',to);
    }
    buttons[1].querySelector('svg').style.display=current?'none':'';
    images.forEach((img,i)=>{
      img.classList.toggle('shown',i===current);
      img.setAttribute('aria-hidden',String(i!==current));
    });
    controls.querySelector('.slide-number').textContent=String(current+1).padStart(2,'0');
    controls.querySelectorAll('i').forEach((line,i)=>line.classList.toggle('selected',i===current));
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      copy.animate([{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:250,easing:'ease-out'});
    }
  }
  for (const button of controls.querySelectorAll('button')) {
    button.addEventListener('click',()=>moveBy(Number(button.dataset.slide)));
  }
  controls.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    moveBy(event.key==='ArrowLeft'?-1:1);
  });
  let start;
  hero.addEventListener('touchstart',e=>{
    start = e.touches.length===1 && !e.target.closest('a,button') ? e.touches[0] : null;
  },{passive:true});
  hero.addEventListener('touchend',e=>{
    if (!start || e.touches.length) return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    const dy=e.changedTouches[0].clientY-start.clientY;
    start=null;
    if (Math.abs(dx)>65 && Math.abs(dy)<Math.abs(dx)*.45) moveBy(dx<0?1:-1);
  },{passive:true});
  controls.hidden=false;
}
document.querySelectorAll('.launch').forEach(setupServiceGallery);
