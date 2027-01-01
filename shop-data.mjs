// Public data only. Until a price or stock count is verified, leave it null.
// Multiple products can use the same category and illustration.
export const products = [
  { category: 'Phones', name: 'Smartphones', detail: 'iPhone & Android', art: 'phone', price: null, stock: null },
  { category: 'Cases', name: 'Protective cases', detail: 'Clear, slim & rugged', art: 'case', price: null, stock: null },
  { category: 'Chargers', name: 'USB-C chargers', detail: 'Wall plugs & fast charging', art: 'plug', price: null, stock: null },
  { category: 'Headphones', name: 'Wireless headphones', detail: 'Over-ear audio', art: 'audio', price: null, stock: null },
  { category: 'Speakers', name: 'Bluetooth speakers', detail: 'Portable audio', art: 'speaker', price: null, stock: null },
  { category: 'Smartwatches', name: 'Smartwatches', detail: 'Fitness & everyday wear', art: 'watch', price: null, stock: null },
  { category: 'Perfumes', name: 'Fragrances', detail: 'Perfumes & gifts', art: 'perfume', price: null, stock: null },
  { category: 'Headphones', name: 'Wireless earbuds', detail: 'In-ear audio', art: 'buds', price: null, stock: null }
];

export const models = {
  Apple: ['iPhone SE (2022)', 'iPhone 11', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Pro', 'iPhone 14 Pro Max', 'iPhone 15', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'iPhone 17', 'iPhone 17 Pro', 'iPhone 17 Pro Max'],
  Samsung: ['Galaxy A06', 'Galaxy A15', 'Galaxy A16', 'Galaxy A35', 'Galaxy A55', 'Galaxy S21', 'Galaxy S22', 'Galaxy S22 Ultra', 'Galaxy S23', 'Galaxy S23 Ultra', 'Galaxy S24', 'Galaxy S24 Ultra', 'Galaxy S25', 'Galaxy S25 Ultra'],
  Google: ['Pixel 7', 'Pixel 7 Pro', 'Pixel 8', 'Pixel 8a', 'Pixel 8 Pro', 'Pixel 9', 'Pixel 9 Pro', 'Pixel 10'],
  Motorola: ['Moto G54', 'Moto G84', 'Moto G85'],
  Xiaomi: ['Redmi Note 12', 'Redmi Note 13', 'Redmi Note 14'],
  Other: []
};

// Prices in pence. Match the four form values exactly. See tests for examples.
export const repairPrices = [];

// Set only after deploying the private service with HTTPS and testing retention.
export const privateApi = '';

// Browser-safe publishable key only. Never use a secret key here.
export const publicAuthKey = '';

export const issueOptions = ['Screen replacement enquiry', 'Battery replacement enquiry', 'Charging port repair enquiry', 'Speaker or microphone enquiry', 'Back glass or housing enquiry', 'Diagnostic enquiry'];

export const preferenceOptions = ['Please recommend the best value option', 'Lowest suitable cost', 'Better quality / premium option', 'Closest available quality to original'];
