// A type and structure filter, not an antivirus scanner. Staff still scan before opening.
export async function inspect(bytes,{PDFDocument,PDFDict,PDFArray,PDFStream,PDFName}) {
  const ascii = new TextDecoder('latin1');
  if (!/^%PDF-(1\.[0-7]|2\.0)\s/.test(ascii.decode(bytes.slice(0,10))) ||
      !/startxref\s+\d+\s+%%EOF\s*$/.test(ascii.decode(bytes.slice(-1024)))) throw Error('PDF');
  const doc = await PDFDocument.load(bytes,{throwOnInvalidObject:true,updateMetadata:false});
  if (doc.isEncrypted) throw Error('encrypted');
  const blocked = new Set(['JavaScript','JS','AA','OpenAction','Launch','SubmitForm','ImportData','GoToR',
    'GoToE','Rendition','Sound','Movie','RichMedia','Filespec','EmbeddedFile','EmbeddedFiles','FileAttachment',
    'XFA','AcroForm','3D','RichMediaContent','Encrypt']);
  const seen = new Set();
  let work = 0;
  function walk(obj,depth=0) {
    if (depth>60 || ++work>200000) throw Error('complex');
    if (obj instanceof PDFName) {
      if (blocked.has(obj.decodeText())) throw Error('active');
      return;
    }
    if (seen.has(obj)) return;
    seen.add(obj);
    if (obj instanceof PDFStream) walk(obj.dict,depth+1);
    else if (obj instanceof PDFDict) {
      for (const [name,item] of obj.entries()) { walk(name,depth+1); walk(item,depth+1); }
    } else if (obj instanceof PDFArray) {
      for (const item of obj.asArray()) walk(item,depth+1);
    }
  }
  for(const [,obj] of doc.context.enumerateIndirectObjects()) walk(obj);
  const n = doc.getPageCount();
  if (!n || n>500) throw Error('pages');
  return n;
}
