import axios from 'axios';
import { config } from '../config.js';
import { detectPlatform, isAllowedHost, normalizeUrl } from './platforms.js';
import { parseProduct } from './parse.js';

const USER_AGENTS = [
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
];

/**
 * Best effort: tell each marketplace which delivery area to price for.
 * These cookie names are what the sites' web apps are known to use, but they are
 * private and can change, so verify per platform (see README) and adjust here.
 * Ignored when FETCH_PROXY_TEMPLATE is used (the proxy sends its own request).
 */
export function locationHeaders(platform, loc) {
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return {};
  const { lat, lng, pincode = '', city = '', label = '' } = loc;
  const enc = encodeURIComponent;
  switch (platform) {
    case 'instamart':
    case 'swiggy_food':
      return {
        Cookie: `userLocation=${enc(JSON.stringify({ lat, lng, address: label, area: '', showUserDefaultAddressHint: false }))}`,
      };
    case 'blinkit':
      return { Cookie: `gr_1_lat=${lat}; gr_1_lon=${lng}; gr_1_locality=${enc(city)}`, lat: String(lat), lon: String(lng) };
    case 'bigbasket':
      return { Cookie: `_bb_pin_code=${pincode}; _bb_lat_long=${Buffer.from(`${lat}|${lng}`).toString('base64')}` };
    case 'zepto':
      return { Cookie: `latitude=${lat}; longitude=${lng}` };
    default:
      return {};
  }
}

export async function fetchProduct(rawUrl, location) {
  const platform = detectPlatform(rawUrl);
  const url = normalizeUrl(rawUrl);
  if (!platform || !url) throw new Error('Unsupported or invalid URL');

  const target = config.proxyTemplate
    ? config.proxyTemplate.replace('{url}', encodeURIComponent(url.toString()))
    : url.toString();

  const res = await axios.get(target, {
    timeout: 25000,
    maxRedirects: 5,
    maxContentLength: 5 * 1024 * 1024,
    responseType: 'text',
    transformResponse: (d) => d,
    validateStatus: () => true,
    headers: {
      'User-Agent': USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
      'Accept-Language': 'en-IN,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
      ...(config.proxyTemplate ? {} : locationHeaders(platform, location)),
    },
    // Short links (amzn.to, fkrt.it ...) redirect; never follow to a non-marketplace host.
    beforeRedirect: (options) => {
      if (!config.proxyTemplate && !isAllowedHost(options.hostname)) {
        throw new Error('Redirected to a disallowed host');
      }
    },
  });

  if (res.status >= 400) {
    throw new Error(`${platform} responded with HTTP ${res.status}`);
  }
  return { platform, ...parseProduct(platform, String(res.data)) };
}
