#!/usr/bin/env node
/**
 * Sync shared site chrome into the root HTML files that GitHub Pages serves
 * directly from the main branch. Vite is used only for local preview/build.
 *
 * Usage:
 *   node scripts/sync-site.mjs          # write synced HTML
 *   node scripts/sync-site.mjs --check  # fail if HTML is out of date
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");

const DEFAULT_WA =
  "https://wa.me/447337323727?text=Hi%20MH%20Connect%2C%20I%20would%20like%20to%20make%20an%20enquiry.";
const WARRANTY_WA =
  "https://wa.me/447337323727?text=Hi%20MH%20Connect%2C%20I%20need%20help%20with%20a%20warranty%20or%20aftercare%20question.";

const PAGES = {
  "shop.html": { active: "shop" },
  "index.html": { active: "home" },
  "phone-repairs.html": { active: "repairs" },
  "accessories.html": { active: "accessories" },
  "printing.html": { active: "printing" },
  "watches-jewellery.html": { active: "watches" },
  "contact.html": { active: "contact" },
  "warranty.html": {
    active: "",
    topWaHref: WARRANTY_WA,
    navWaHref: WARRANTY_WA,
    navWaLabel: "Get Support"
  },
  "review.html": { active: "" },
  "privacy.html": { active: "" },
  "404.html": { active: "" }
};

const IMAGE_META = {
  "https://mhconnect.uk/assets/photos/shop-front.webp": {
    alt: "MH Connect storefront at 59 Lower Addiscombe Road, Croydon",
    width: "1448",
    height: "1086"
  },
  "https://mhconnect.uk/assets/photos/shop-interior.webp": {
    alt: "Inside MH Connect in Addiscombe, Croydon, showing the counter and phone accessories",
    width: "1122",
    height: "1402"
  },
  "https://mhconnect.uk/assets/photos/mh-connect-logo.png": {
    alt: "MH Connect logo",
    width: "512",
    height: "512"
  }
};

const headerTemplate = read("partials/header.html").trimEnd();
const footerPartial = read("partials/footer.html").trimEnd();
const assetVersion = read("partials/asset-version.txt").trim();

function read(relPath) {
  return readFileSync(resolve(root, relPath), "utf8");
}

function navClass(active, key) {
  return active === key ? ' class="active"' : "";
}

function renderHeader(page) {
  return headerTemplate
    .replaceAll("{{TOP_WA_HREF}}", page.topWaHref || DEFAULT_WA)
    .replaceAll("{{NAV_WA_HREF}}", page.navWaHref || DEFAULT_WA)
    .replaceAll("{{NAV_WA_LABEL}}", page.navWaLabel || "WhatsApp Us")
    .replaceAll("{{NAV_SHOP}}", navClass(page.active, "shop"))
    .replaceAll("{{NAV_HOME}}", navClass(page.active, "home"))
    .replaceAll("{{NAV_REPAIRS}}", navClass(page.active, "repairs"))
    .replaceAll("{{NAV_ACCESSORIES}}", navClass(page.active, "accessories"))
    .replaceAll("{{NAV_PRINTING}}", navClass(page.active, "printing"))
    .replaceAll("{{NAV_WATCHES}}", navClass(page.active, "watches"))
    .replaceAll("{{NAV_CONTACT}}", navClass(page.active, "contact"));
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function stripTags(value) {
  return decodeHtml(value.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

function extractFaqs(html) {
  const listMatch = html.match(/<div class="faq-list[\s\S]*?<\/div>/);
  if (!listMatch) return [];
  return [...listMatch[0].matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(
    (match) => ({
      question: stripTags(match[1]),
      answer: stripTags(match[2])
    })
  );
}

function faqJsonLd(faqs) {
  return `<script type="application/ld+json">
${JSON.stringify(
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  },
  null,
  2
)}
</script>`;
}

function upsertFaqJsonLd(html, faqs) {
  const withoutFaq = html.replace(
    /\n?\s*<script type="application\/ld\+json">(?:(?!<\/script>)[\s\S])*?"@type":\s*"FAQPage"(?:(?!<\/script>)[\s\S])*?<\/script>/g,
    ""
  );
  if (!faqs.length) return withoutFaq;
  if (!withoutFaq.includes("</head>")) {
    throw new Error("Missing </head> while inserting FAQ JSON-LD");
  }
  return withoutFaq.replace("</head>", `  ${faqJsonLd(faqs)}\n</head>`);
}

function getMeta(html, attr, name) {
  const pattern = new RegExp(
    `<meta[^>]*${attr}=["']${name}["'][^>]*content=["']([^"']*)["'][^>]*>|<meta[^>]*content=["']([^"']*)["'][^>]*${attr}=["']${name}["'][^>]*>`,
    "i"
  );
  const match = html.match(pattern);
  return match ? match[1] || match[2] : "";
}

function ensureSocialMeta(html, fileName) {
  const title = stripTags((html.match(/<title>([\s\S]*?)<\/title>/) || [, ""])[1]);
  const description = getMeta(html, "name", "description");
  let image = getMeta(html, "property", "og:image");

  if (!html.includes('property="og:title"') && title) {
    html = html.replace(
      /<meta name="theme-color"[^>]*>/,
      (block) =>
        `${block}\n  <meta property="og:title" content="${title.replace(/"/g, "&quot;")}" />`
    );
  }
  if (!html.includes('property="og:description"') && description) {
    html = html.replace(
      /<meta property="og:title"[^>]*>/,
      (block) => `${block}\n  <meta property="og:description" content="${description}" />`
    );
  }
  if (!html.includes('property="og:type"')) {
    html = html.replace(
      /<meta property="og:description"[^>]*>/,
      (block) => `${block}\n  <meta property="og:type" content="website" />`
    );
  }
  if (!html.includes('property="og:site_name"')) {
    html = html.replace(
      /<meta property="og:type"[^>]*>/,
      (block) => `${block}\n  <meta property="og:site_name" content="MH Connect" />`
    );
  }
  if (!image) {
    image = "https://mhconnect.uk/assets/photos/shop-front.webp";
    html = html.replace(
      /<meta property="og:site_name"[^>]*>/,
      (block) => `${block}\n  <meta property="og:image" content="${image}" />`
    );
  }

  const imageMeta = IMAGE_META[image];
  if (!imageMeta) {
    throw new Error(`${fileName}: unknown og:image ${image}`);
  }

  const ogTitle = getMeta(html, "property", "og:title") || title;
  const ogDescription = getMeta(html, "property", "og:description") || description;

  const socialBlock = [
    `  <meta property="og:image" content="${image}" />`,
    `  <meta property="og:image:alt" content="${imageMeta.alt}" />`,
    `  <meta property="og:image:width" content="${imageMeta.width}" />`,
    `  <meta property="og:image:height" content="${imageMeta.height}" />`,
    `  <meta name="twitter:card" content="summary_large_image" />`,
    `  <meta name="twitter:title" content="${ogTitle}" />`,
    `  <meta name="twitter:description" content="${ogDescription}" />`,
    `  <meta name="twitter:image" content="${image}" />`
  ].join("\n");

  html = html.replace(
    /  <meta property="og:image" content="[^"]*" \/>\n(?:  <meta property="og:image:[^"]+" content="[^"]*" \/>\n)*(?:  <meta name="twitter:[^"]+" content="[^"]*" \/>\n)*/g,
    `${socialBlock}\n`
  );

  if (!html.includes('rel="apple-touch-icon"')) {
    html = html.replace(
      /<link rel="icon" href="assets\/photos\/mh-connect-logo-160\.png" \/>/,
      `<link rel="icon" href="assets/photos/mh-connect-logo-160.png" />\n  <link rel="apple-touch-icon" href="assets/photos/mh-connect-logo-160.png" />`
    );
  }

  return html;
}

function syncHtml(fileName, page) {
  let html = read(fileName);
  const shop = fileName === "shop.html";
  const storefront = shop || fileName === "index.html";
  const links = template => template.replaceAll("{{STORE}}", shop ? "" : "shop.html")
    .replaceAll("{{HOME}}", shop ? "#home" : "/");
  const header = storefront
    ? links(read("partials/store-header.html").trimEnd()).replace("{{BAG}}", shop
        ? '<button type="button" class="bag-toggle" aria-label="Open collection bag"><i data-icon="bag"></i><span data-count hidden>0</span></button>'
        : '<a href="shop.html#products" class="bag-toggle" aria-label="Shop products"><i data-icon="bag"></i></a>')
    : renderHeader(page);
  if (storefront) {
    html = html.replace(/<!-- store:start -->[\s\S]*?<!-- store:end -->/,
      `<!-- store:start -->\n    ${links(read("partials/store-intro.html").trimEnd())}\n    <!-- store:end -->`);
  }

  if (!/<header class="site-header(?: store-header)?"[\s\S]*?<\/header>/.test(html)) {
    throw new Error(`${fileName}: shared header not found`);
  }
  if (!/<footer class="site-footer"[\s\S]*?<\/footer>/.test(html)) {
    throw new Error(`${fileName}: shared footer not found`);
  }

  html = html.replace(/<body([^>]*)>/, (match, attrs) => {
    if (/\bpage-premium\b/.test(attrs)) return match;
    if (/class="/.test(attrs)) return `<body${attrs.replace(/class="/, 'class="page-premium ')}>`;
    return `<body class="page-premium"${attrs}>`;
  });
  html = html.replace(/<header class="site-header(?: store-header)?"[\s\S]*?<\/header>/, header);
  html = html.replace(/<footer class="site-footer"[\s\S]*?<\/footer>/, footerPartial);
  html = html.replace(/site\.css\?v=[^"]+/g, `site.css?v=${assetVersion}`);
  html = html.replace(/script\.js\?v=[^"]+/g, `script.js?v=${assetVersion}`);
  html = html.replace(/shop\.mjs\?v=[^"]+/g, `shop.mjs?v=${assetVersion}`);
  if (["shop.html", "phone-repairs.html"].includes(fileName)) {
    html = html.replace(/<form [^>]*id="repair-form"[\s\S]*?<\/form>/, read("partials/repair.html").trim());
  }
  html = ensureSocialMeta(html, fileName);
  html = upsertFaqJsonLd(html, extractFaqs(html));
  return html;
}

let failed = false;
for (const [fileName, page] of Object.entries(PAGES)) {
  const next = syncHtml(fileName, page);
  const current = read(fileName);
  if (next === current) continue;
  if (checkOnly) {
    console.error(`${fileName} is out of sync with shared partials or SEO helpers.`);
    failed = true;
    continue;
  }
  writeFileSync(resolve(root, fileName), next);
  console.log(`updated ${fileName}`);
}

if (checkOnly && failed) {
  process.exit(1);
}

if (checkOnly) {
  console.log("Shared partials, asset versions, social tags and FAQ JSON-LD are in sync.");
} else {
  console.log("Site chrome synced into root HTML files for GitHub Pages.");
}
