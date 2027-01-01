export const money = pence => Number.isSafeInteger(pence) && pence >= 0
  ? '£' + (pence / 100).toFixed(2) : 'Ask for price';

export function availability(stock) {
  if (!Number.isSafeInteger(stock) || stock < 0) return 'Check stock';
  return stock ? stock + ' in stock' : 'Out of stock';
}

export function repairEstimate(prices, selection) {
  // A generic rate cannot safely price a variant, assembly or supply-only request.
  if (selection.brand === 'Samsung' || selection.request_type === 'Part only') return null;
  const keys = ['brand', 'model', 'issue', 'preference'];
  const matches = prices.filter(row => keys.every(key => selection[key] && row[key] === selection[key]));
  return matches.length === 1 && matches[0].price > 0 && Number.isSafeInteger(matches[0].price)
    ? matches[0].price : null;
}

export const printChoices = {
  size: ['A4', 'A5', 'Other'],
  colour: ['Black & white', 'Colour'],
  sides: ['Single-sided', 'Double-sided'],
  finish: ['No finishing', 'Laminate each sheet', 'Staple each copy']
};

export function validPrint(job) {
  return Object.entries(printChoices).every(([key, values]) => values.includes(job[key]))
    && [job.pages, job.copies].every(n => Number.isInteger(n) && n >= 1 && n <= 500);
}

export function printEstimate(job) {
  if (!validPrint(job) || job.size !== 'A4' || job.finish === 'Staple each copy') return null;
  const { pages, copies } = job;
  const colour = job.colour === 'Colour';
  const duplex = job.sides === 'Double-sided';
  const singleRate = colour ? 100 : 50;
  const doubleRate = colour ? 150 : 80;
  const sheets = duplex ? Math.ceil(pages / 2) : pages;
  // Each copy starts on a fresh sheet. A trailing odd page is single-sided.
  const print = duplex
    ? Math.floor(pages / 2) * doubleRate + (pages % 2) * singleRate
    : pages * (pages * copies >= 10 ? singleRate * 0.8 : singleRate);
  return copies * (print + (job.finish === 'Laminate each sheet' ? sheets * 200 : 0));
}

export function screenModels(phones, fit) {
  if (fit === 'lcd') return phones;
  if (fit === 'oled') return phones.filter(name => !/^iPhone (7|8|SE|XR|11$)/.test(name));
  return [];
}

export function galaxyModels(phones, series) {
  return phones.filter(name => name.startsWith('Galaxy ' + series));
}

export function matchesProduct(product, query, phones = [], samsung = []) {
  if (product.series) {
    // Broad routing only, never infer a compatible part from a model number.
    query = query.replace(/\bsm[- ]?([asg])\d[\w/]*\b/ig, (_, letter) =>
      letter.toUpperCase() === 'A' ? 'Galaxy A' : 'Galaxy S');
    const family = query.match(/\b(?:galaxy\s*)?([as])(?=\d|\s|$)/i)?.[1];
    if (family && family.toUpperCase() !== product.series) return false;
    query = query.replace(/\bgalaxy(?=[as]\d)/ig, 'Galaxy ').replace(/\b([as])\s+(?=\d)/ig, '$1');
  }
  const normalise = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const number = query.match(/(?:iphone\s*|\b)(\d{1,2})\b/i)?.[1];
  if (product.fit && number && !screenModels(phones, product.fit).some(name => name.split(' ')[1] === number)) return false;
  const terms = [product.name, product.category, product.detail, product.keywords || '', ...screenModels(phones, product.fit),
    ...(product.series ? galaxyModels(samsung, product.series) : [])].map(normalise);
  return query.toLowerCase().replace(/usb[ -]+c/g, 'usbc').trim().split(/\s+/)
    .every(word => terms.some(term => term.includes(normalise(word))));
}
