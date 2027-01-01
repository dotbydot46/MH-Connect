// Public data only. Until a price or stock count is verified, leave it null.
// Multiple products can use the same category and illustration.
export const products = [
  { category: 'Screens', name: 'iPhone InCell LCD', detail: 'iPhone 7 to 17 Pro Max · check fit', art: 'phone', keywords: 'replacement display screen repair', fit: 'lcd', price: null, stock: null },
  { category: 'Screens', name: 'iPhone OLED screen', detail: 'Compatible iPhones · check model', art: 'phone', keywords: 'replacement display repair', fit: 'oled', price: null, stock: null },
  ...['A', 'S'].map(series => ({
    category: 'Parts', name: 'Samsung Galaxy ' + series + ' parts', series,
    detail: 'Screens, batteries & more · fitting optional', art: 'phone',
    keywords: 'display replacement repair fitting fitted part only screen frame charging port battery speaker microphone back glass housing service pack OLED LCD 4G 5G plus',
    price: null, stock: null
  })),
  { category: 'Cables', name: 'Charging cables', detail: 'Ask for your connector and length', art: 'plug', keywords: 'USB C Lightning type C cable', advice: 'Tell us your device, the connector on your charger and your preferred cable length.', price: null, stock: null },
  { category: 'Protection', name: 'Screen protectors', detail: 'Ask for a fit for your phone', art: 'case', keywords: 'glass film protector iPhone Samsung Galaxy', advice: 'Tell us your exact model and whether you would like us to fit the protector.', price: null, stock: null },
  { category: 'Phones', name: 'Smartphones', detail: 'iPhone & Android', art: 'phone', price: null, stock: null },
  { category: 'Cases', name: 'Protective cases', detail: 'Clear, slim & rugged', art: 'case', keywords: 'phone covers iPhone Samsung Galaxy', price: null, stock: null },
  { category: 'Chargers', name: 'USB-C chargers', detail: 'Wall plugs & fast charging', art: 'plug', keywords: 'USB C cable type C adapter', price: null, stock: null },
  { category: 'Headphones', name: 'Wireless headphones', detail: 'Over-ear audio', art: 'audio', price: null, stock: null },
  { category: 'Speakers', name: 'Bluetooth speakers', detail: 'Portable audio', art: 'speaker', keywords: 'wireless portable speakers', price: null, stock: null },
  { category: 'Smartwatches', name: 'Smartwatches', detail: 'Fitness & everyday wear', art: 'watch', price: null, stock: null },
  { category: 'Perfumes', name: 'Fragrances', detail: 'Perfumes & gifts', art: 'perfume', price: null, stock: null },
  { category: 'Headphones', name: 'Wireless earbuds', detail: 'In-ear audio', art: 'buds', keywords: 'Bluetooth in-ear earphones', price: null, stock: null }
];

export const models = {
  Apple: ['iPhone 7', 'iPhone 7 Plus', 'iPhone 8', 'iPhone 8 Plus', 'iPhone SE (2020)', 'iPhone SE (2022)', 'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max', 'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max', 'iPhone 12 mini', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max', 'iPhone 13 mini', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max', 'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16e', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'iPhone Air', 'iPhone 17', 'iPhone 17 Pro', 'iPhone 17 Pro Max'],
  Samsung: [
    'Galaxy A06', 'Galaxy A12', 'Galaxy A13', 'Galaxy A14', 'Galaxy A15', 'Galaxy A16',
    'Galaxy A25', 'Galaxy A26', 'Galaxy A32', 'Galaxy A34', 'Galaxy A35', 'Galaxy A36',
    'Galaxy A52', 'Galaxy A53', 'Galaxy A54', 'Galaxy A55', 'Galaxy A56',
    'Galaxy S20', 'Galaxy S20+', 'Galaxy S20 Ultra', 'Galaxy S20 FE',
    'Galaxy S21', 'Galaxy S21+', 'Galaxy S21 Ultra', 'Galaxy S21 FE',
    'Galaxy S22', 'Galaxy S22+', 'Galaxy S22 Ultra',
    'Galaxy S23', 'Galaxy S23+', 'Galaxy S23 Ultra', 'Galaxy S23 FE',
    'Galaxy S24', 'Galaxy S24+', 'Galaxy S24 Ultra', 'Galaxy S24 FE',
    'Galaxy S25', 'Galaxy S25+', 'Galaxy S25 Ultra', 'Galaxy S25 Edge', 'Galaxy S25 FE',
    'Galaxy S26', 'Galaxy S26+', 'Galaxy S26 Ultra'
  ],
  Google: ['Pixel 7', 'Pixel 7 Pro', 'Pixel 8', 'Pixel 8a', 'Pixel 8 Pro', 'Pixel 9', 'Pixel 9 Pro', 'Pixel 10'],
  Motorola: ['Moto G54', 'Moto G84', 'Moto G85'],
  Xiaomi: ['Redmi Note 12', 'Redmi Note 13', 'Redmi Note 14'],
  Other: []
};

// Prices in pence. Samsung requests always require staff review. Match the four form values exactly for other brands. See tests for examples.
export const repairPrices = [];

// Set only after deploying the private service with HTTPS and testing retention.
export const privateApi = '';
