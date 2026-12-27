import { assertEquals } from "jsr:@std/assert@1";
import { formatPence, quotePrintJob } from "../_shared/print-pricing.js";

Deno.test("single-sided B/W uses 50p until 10 printed sides, then 40p", () => {
  assertEquals(quotePrintJob({ filePages: [1], colour: "bw", sides: "single", copies: 1 }).totalPence, 50);
  assertEquals(quotePrintJob({ filePages: [9], colour: "bw", sides: "single", copies: 1 }).totalPence, 450);
  assertEquals(quotePrintJob({ filePages: [5], colour: "bw", sides: "single", copies: 2 }).totalPence, 400);
});

Deno.test("colour uses £1.00 and 80p for 10+ sides", () => {
  assertEquals(quotePrintJob({ filePages: [3], colour: "colour", sides: "single", copies: 1 }).totalPence, 300);
  assertEquals(quotePrintJob({ filePages: [12], colour: "colour", sides: "single", copies: 1 }).totalPence, 960);
});

Deno.test("double-sided charges per sheet and an odd last page at the single-sided rate", () => {
  const quote = quotePrintJob({ filePages: [5, 2], colour: "bw", sides: "double", copies: 1 });
  // 5 pages = 2 full sheets + 1 one-sided; 2 pages = 1 full sheet.
  assertEquals(quote.lines!.map((line) => [line.quantity, line.unitPence]), [[3, 80], [1, 50]]);
  assertEquals(quote.totalPence, 290);
  assertEquals(quotePrintJob({ filePages: [2], colour: "colour", sides: "double", copies: 3 }).totalPence, 450);
});

Deno.test("limits are enforced", () => {
  assertEquals(quotePrintJob({ filePages: [301], colour: "bw", sides: "single", copies: 1 }).ok, false);
  assertEquals(quotePrintJob({ filePages: [1], colour: "bw", sides: "single", copies: 21 }).ok, false);
  assertEquals(quotePrintJob({ filePages: [1], colour: "red", sides: "single", copies: 1 }).ok, false);
  assertEquals(quotePrintJob({ filePages: [], colour: "bw", sides: "single", copies: 1 }).ok, false);
  assertEquals(formatPence(1250), "£12.50");
});
