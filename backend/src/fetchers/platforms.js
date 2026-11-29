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
