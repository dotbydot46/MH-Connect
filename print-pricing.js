// Shared by the website and the Supabase functions. The server copy in
// supabase/functions/_shared/print-pricing.js must stay byte-identical;
// `npm run check` fails if they drift.

export const PRINT_PRICES_PENCE = Object.freeze({
  bw: Object.freeze({ single: 50, bulk: 40, double: 80 }),
  colour: Object.freeze({ single: 100, bulk: 80, double: 150 })
});

export const BULK_MIN_SIDES = 10;

export const PRINT_LIMITS = Object.freeze({
  maxFiles: 5,
  maxFileBytes: 15 * 1024 * 1024,
  maxTotalBytes: 40 * 1024 * 1024,
  maxCopies: 20,
  maxPrintedSides: 300
});

export const PRINT_FILE_TYPES = Object.freeze({
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG"
});

export const COLOUR_LABELS = Object.freeze({ bw: "Black and white", colour: "Colour" });
export const SIDES_LABELS = Object.freeze({ single: "Single-sided", double: "Double-sided" });

export function formatPence(pence) {
  return `£${(pence / 100).toFixed(2)}`;
}

/**
 * Price an A4 print job from the page count of each file.
 *
 * Single-sided: every printed side uses the single rate, or the bulk rate when
 * the order prints 10 or more sides. Double-sided: each full sheet uses the
 * double-sided rate; an odd last page is a one-sided sheet at the single-sided rate.
 */
export function quotePrintJob({ filePages, colour, sides, copies }) {
  const prices = PRINT_PRICES_PENCE[colour];
  if (!prices) return { ok: false, error: "Choose black and white or colour printing." };
  if (sides !== "single" && sides !== "double") {
    return { ok: false, error: "Choose single-sided or double-sided printing." };
  }
  if (!Number.isInteger(copies) || copies < 1 || copies > PRINT_LIMITS.maxCopies) {
    return { ok: false, error: `Choose between 1 and ${PRINT_LIMITS.maxCopies} copies.` };
  }
  if (!Array.isArray(filePages) || filePages.length < 1 || filePages.length > PRINT_LIMITS.maxFiles) {
    return { ok: false, error: `Upload between 1 and ${PRINT_LIMITS.maxFiles} files.` };
  }
  if (filePages.some((pages) => !Number.isInteger(pages) || pages < 1)) {
    return { ok: false, error: "Every file needs at least one printable page." };
  }

  const pages = filePages.reduce((sum, value) => sum + value, 0);
  const printedSides = pages * copies;
  if (printedSides > PRINT_LIMITS.maxPrintedSides) {
    return {
      ok: false,
      error: `Online orders are limited to ${PRINT_LIMITS.maxPrintedSides} printed pages. Please contact the shop for larger jobs.`
    };
  }

  const singleRate = printedSides >= BULK_MIN_SIDES ? prices.bulk : prices.single;
  const lines = [];

  if (sides === "single") {
    lines.push({ label: `${printedSides} single-sided page${printedSides === 1 ? "" : "s"}`, quantity: printedSides, unitPence: singleRate });
  } else {
    const fullSheets = filePages.reduce((sum, value) => sum + Math.floor(value / 2), 0) * copies;
    const oneSidedSheets = filePages.reduce((sum, value) => sum + (value % 2), 0) * copies;
    if (fullSheets) {
      lines.push({ label: `${fullSheets} double-sided sheet${fullSheets === 1 ? "" : "s"}`, quantity: fullSheets, unitPence: prices.double });
    }
    if (oneSidedSheets) {
      lines.push({ label: `${oneSidedSheets} single-sided last page${oneSidedSheets === 1 ? "" : "s"}`, quantity: oneSidedSheets, unitPence: singleRate });
    }
  }

  for (const line of lines) line.totalPence = line.quantity * line.unitPence;
  const totalPence = lines.reduce((sum, line) => sum + line.totalPence, 0);
  const sheets = lines.reduce((sum, line) => sum + line.quantity, 0);

  return { ok: true, pages, copies, printedSides, sheets, colour, sides, lines, totalPence };
}
