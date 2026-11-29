import axios from 'axios';
import { config } from '../config.js';
import { detectPlatform, isAllowedHost, normalizeUrl } from './platforms.js';
import { parseProduct } from './parse.js';

const USER_AGENTS = [
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
];

export async function fetchProduct(rawUrl) {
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
