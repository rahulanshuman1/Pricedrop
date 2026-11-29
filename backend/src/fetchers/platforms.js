// Platform detection + host allowlist (also acts as SSRF protection:
// users can only add URLs that belong to these marketplaces).

const RULES = [
  { key: 'amazon', hosts: ['amazon.in', 'amzn.in', 'amzn.to', 'a.co'] },
  { key: 'flipkart', hosts: ['flipkart.com', 'fkrt.it', 'fkrt.cc'] },
  { key: 'bigbasket', hosts: ['bigbasket.com'] },
  { key: 'zepto', hosts: ['zepto.com', 'zeptonow.com'] },
  { key: 'blinkit', hosts: ['blinkit.com', 'grofers.com'] },
  { key: 'swiggy', hosts: ['swiggy.com', 'swiggy.in'] }, // resolved to instamart / swiggy_food below
];

export const PLATFORM_LABELS = {
  amazon: 'Amazon',
  flipkart: 'Flipkart',
  bigbasket: 'BigBasket',
  zepto: 'Zepto',
  blinkit: 'Blinkit',
  instamart: 'Swiggy Instamart',
  swiggy_food: 'Swiggy Food',
};

const hostMatches = (host, base) => host === base || host.endsWith(`.${base}`);

export function isAllowedHost(host) {
  const h = String(host || '').toLowerCase();
  return RULES.some((r) => r.hosts.some((b) => hostMatches(h, b)));
}

export function normalizeUrl(input) {
  let u;
  try {
    u = new URL(String(input).trim());
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(u.protocol)) return null;
  u.protocol = 'https:';
  u.hash = '';
  return u;
}

export function detectPlatform(input) {
  const u = normalizeUrl(input);
  if (!u) return null;
  const host = u.hostname.toLowerCase();
  const rule = RULES.find((r) => r.hosts.some((b) => hostMatches(host, b)));
  if (!rule) return null;
  if (rule.key === 'swiggy') {
    return u.pathname.toLowerCase().includes('instamart') ? 'instamart' : 'swiggy_food';
  }
  return rule.key;
}

// A marketplace homepage / category page has no single price, so only accept item links.
const PRODUCT_PATTERNS = {
  amazon: /\/(dp|gp\/product|gp\/aw\/d|d)\/[A-Z0-9]{8,}/i,
  flipkart: /\/p\/|[?&]pid=/i,
  bigbasket: /\/pd\/\d+/i,
  zepto: /\/pn\//i,
  blinkit: /\/prn\//i,
  instamart: /\/item\//i,
  swiggy_food: /\/restaurants\//i,
};
const SHORT_HOSTS = ['amzn.in', 'amzn.to', 'a.co', 'fkrt.it', 'fkrt.cc', 'dl.flipkart.com'];

export function validateProductUrl(input) {
  const u = normalizeUrl(input);
  const platform = u && detectPlatform(input);
  if (!platform) {
    return {
      ok: false,
      error: 'Paste a product link from Amazon, Flipkart, BigBasket, Zepto, Blinkit, Swiggy Instamart or Swiggy Food',
    };
  }
  if (SHORT_HOSTS.includes(u.hostname.toLowerCase())) return { ok: true, platform, url: u };
  if (!PRODUCT_PATTERNS[platform].test(u.pathname + u.search)) {
    return {
      ok: false,
      platform,
      error: 'That looks like a home or category page, not a single item. Open one product and copy its link (Share > Copy link).',
    };
  }
  return { ok: true, platform, url: u };
}
