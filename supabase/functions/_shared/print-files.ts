import { PDFDocument } from "npm:pdf-lib@1.17.1";

export type PrintFileType = "application/pdf" | "image/jpeg" | "image/png";

export function sniffFileType(bytes: Uint8Array): PrintFileType | null {
  const starts = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  return null;
}

export type PageCountResult = { ok: true; pages: number } | { ok: false; error: string };

export async function countPrintablePages(bytes: Uint8Array, type: PrintFileType): Promise<PageCountResult> {
  if (type !== "application/pdf") return { ok: true, pages: 1 };
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    if (doc.isEncrypted) {
      return { ok: false, error: "is password-protected. Please remove the password or bring it to the shop." };
    }
    const pages = doc.getPageCount();
    if (pages < 1) return { ok: false, error: "has no pages to print." };
    return { ok: true, pages };
  } catch {
    return { ok: false, error: "could not be opened as a PDF. Please export it again or bring it to the shop." };
  }
}
