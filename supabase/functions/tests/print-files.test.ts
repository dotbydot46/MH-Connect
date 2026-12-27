import { assertEquals } from "jsr:@std/assert@1";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import { countPrintablePages, sniffFileType } from "../_shared/print-files.ts";

Deno.test("file types are detected from content, not the file name", async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.addPage();
  const pdf = await doc.save();
  assertEquals(sniffFileType(pdf), "application/pdf");
  assertEquals(sniffFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assertEquals(sniffFileType(new TextEncoder().encode("PK\u0003\u0004 docx")), null);
  assertEquals(await countPrintablePages(pdf, "application/pdf"), { ok: true, pages: 2 });
  assertEquals(await countPrintablePages(new Uint8Array([1]), "image/png"), { ok: true, pages: 1 });
});

Deno.test("a broken PDF is rejected with a helpful message", async () => {
  const result = await countPrintablePages(new TextEncoder().encode("%PDF-1.4 broken"), "application/pdf");
  assertEquals(result.ok, false);
});
