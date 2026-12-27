#!/usr/bin/env node
/**
 * Validate JSON-LD, FAQ parity, local asset/link references and required SEO tags.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const htmlFiles = readdirSync(root).filter((name) => name.endsWith(".html"));
const requiredSeo = [
  'name="twitter:card"',
  'name="twitter:title"',
  'name="twitter:description"',
  'name="twitter:image"',
  'property="og:image:alt"',
  'property="og:image:width"',
  'property="og:image:height"',
  'rel="apple-touch-icon"'
];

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

let errors = 0;
function fail(message) {
  console.error(message);
  errors += 1;
}

for (const fileName of htmlFiles) {
  const html = readFileSync(resolve(root, fileName), "utf8");

  for (const token of requiredSeo) {
    if (!html.includes(token)) fail(`${fileName}: missing ${token}`);
  }

  const jsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const parsed = [];
  for (const [index, block] of jsonBlocks.entries()) {
    try {
      parsed.push(JSON.parse(block[1]));
    } catch (error) {
      fail(`${fileName}: JSON-LD block ${index + 1} is invalid (${error.message})`);
    }
  }

  const faqs = extractFaqs(html);
  const faqPage = parsed.find((item) => item["@type"] === "FAQPage");
  if (faqs.length && !faqPage) {
    fail(`${fileName}: visible FAQ section is missing FAQPage JSON-LD`);
  }
  if (!faqs.length && faqPage) {
    fail(`${fileName}: FAQPage JSON-LD is present without a visible FAQ section`);
  }
  if (faqs.length && faqPage) {
    const entities = faqPage.mainEntity || [];
    if (entities.length !== faqs.length) {
      fail(`${fileName}: FAQPage has ${entities.length} questions, page shows ${faqs.length}`);
    }
    faqs.forEach((faq, index) => {
      const entity = entities[index] || {};
      const answer = entity.acceptedAnswer?.text;
      if (entity.name !== faq.question) {
        fail(`${fileName}: FAQ question ${index + 1} does not match visible text`);
      }
      if (answer !== faq.answer) {
        fail(`${fileName}: FAQ answer ${index + 1} does not match visible text`);
      }
    });
  }

  const refs = [...html.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)].map((match) => match[1]);
  for (const ref of refs) {
    if (
      ref.startsWith("http://") ||
      ref.startsWith("https://") ||
      ref.startsWith("mailto:") ||
      ref.startsWith("tel:") ||
      ref.startsWith("#") ||
      ref.startsWith("data:")
    ) {
      continue;
    }
    const clean = ref.split("#")[0].split("?")[0];
    if (!clean || clean === "/") continue;
    const target = resolve(root, clean);
    if (!existsSync(target)) fail(`${fileName}: broken local reference ${ref}`);
  }
}

const requiredFonts = [
  "assets/fonts/manrope-400.woff2",
  "assets/fonts/manrope-600.woff2",
  "assets/fonts/manrope-700.woff2",
  "assets/fonts/manrope-800.woff2",
  "assets/fonts/fraunces-600.woff2",
  "assets/fonts/fraunces-700.woff2"
];
for (const fileName of requiredFonts) {
  if (!existsSync(resolve(root, fileName))) fail(`Missing font file ${fileName}`);
}

const unused = ["assets/photos/mh-emblem.png", "assets/photos/mh-emblem-160.png"];
for (const fileName of unused) {
  if (existsSync(resolve(root, fileName))) {
    fail(`${fileName} is still present; remove unused emblem assets`);
  }
}

const pricingCopies = ["print-pricing.js", "supabase/functions/_shared/print-pricing.js"];
const [sitePricing, serverPricing] = pricingCopies.map((fileName) => readFileSync(resolve(root, fileName), "utf8"));
if (sitePricing !== serverPricing) {
  fail(`${pricingCopies[1]} must be an exact copy of ${pricingCopies[0]} so the website and server charge the same price`);
}

if (errors) {
  console.error(`Site check failed with ${errors} issue(s).`);
  process.exit(1);
}

console.log(`Checked ${htmlFiles.length} HTML files: JSON-LD, FAQ parity, SEO tags and local references look good.`);
