export const PLATFORMS = [
  { key: 'amazon', label: 'Amazon', short: 'Amazon', color: '#ff9900', glyph: 'a' },
  { key: 'flipkart', label: 'Flipkart', short: 'Flipkart', color: '#2874f0', glyph: 'F' },
  { key: 'bigbasket', label: 'BigBasket', short: 'BigBasket', color: '#84c225', glyph: 'b' },
  { key: 'zepto', label: 'Zepto', short: 'Zepto', color: '#a855f7', glyph: 'Z' },
  { key: 'blinkit', label: 'Blinkit', short: 'Blinkit', color: '#f8cb46', glyph: 'B' },
  { key: 'instamart', label: 'Swiggy Instamart', short: 'Instamart', color: '#fc8019', glyph: 'I' },
  { key: 'swiggy_food', label: 'Swiggy Food', short: 'Food', color: '#f43f5e', glyph: 'S' },
];

export const PLATFORM_MAP = Object.fromEntries(PLATFORMS.map((p) => [p.key, p]));
