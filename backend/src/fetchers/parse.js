import * as cheerio from 'cheerio';

export function toNumber(v) {
  if (v === null || v === undefined) return null;
  const cleaned = String(v).replace(/,/g, '').match(/\d+(\.\d+)?/);
  if (!cleaned) return null;
  const n = parseFloat(cleaned[0]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const first = ($, selectors, attr) => {
  for (const sel of selectors || []) {
    const el = $(sel).first();
    if (!el.length) continue;
    const val = attr ? el.attr(attr) : el.text();
    if (val && String(val).trim()) return String(val).trim();
  }
  return null;
};

// Best-effort selectors. Marketplaces change their markup often, so JSON-LD and
// meta tags are tried first and these act as fallbacks.
const SELECTORS = {
  amazon: {
    title: ['#productTitle'],
    price: [
      '#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen',
      '#corePrice_feature_div .a-price .a-offscreen',
      '.a-price .a-offscreen',
      '#priceblock_dealprice',
      '#priceblock_ourprice',
    ],
    mrp: ['.basisPrice .a-offscreen', '.a-price.a-text-price .a-offscreen'],
    image: ['#landingImage'],
  },
  flipkart: {
    title: ['span.VU-ZEz', 'span.B_NuCI', 'h1'],
    price: ['div.Nx9bqj.CxhGGd', 'div.Nx9bqj', 'div._30jeq3._16Jk6d', 'div._30jeq3'],
    mrp: ['div.yRaY8j', 'div._3I9_wc._2p6lqe', 'div._3I9_wc'],
    image: ['img.DByuf4', 'img._396cs4'],
  },
  bigbasket: { title: ['h1'], price: ['[class*="Pricing"] td', '[class*="PackSelector"] [class*="Price"]'], mrp: [], image: [] },
  zepto: { title: ['h1'], price: ['[data-testid="product-price"]'], mrp: ['[data-testid="product-mrp"]'], image: [] },
  blinkit: { title: ['h1'], price: ['[class*="ProductVariants__PriceContainer"]'], mrp: [], image: [] },
  instamart: { title: ['h1'], price: [], mrp: [], image: [] },
  swiggy_food: { title: ['h1'], price: [], mrp: [], image: [] },
};

function readJsonLd($) {
  const out = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).contents().text());
      const stack = Array.isArray(data) ? [...data] : [data];
      while (stack.length) {
        const node = stack.shift();
        if (!node || typeof node !== 'object') continue;
        if (Array.isArray(node['@graph'])) stack.push(...node['@graph']);
        out.push(node);
      }
    } catch {
      /* ignore malformed block */
    }
  });
  return out;
}

function fromJsonLd($) {
  const nodes = readJsonLd($);
  const type = (n) => [].concat(n['@type'] || []).map(String);
  const product = nodes.find((n) => type(n).some((t) => /Product|MenuItem|Offer/i.test(t)));
  if (!product) return {};
  let offers = product.offers;
  if (Array.isArray(offers)) offers = offers[0];
  const price = toNumber(offers?.price ?? offers?.lowPrice ?? product.price);
  const image = Array.isArray(product.image) ? product.image[0] : product.image;
  const avail = String(offers?.availability || '');
  return {
    title: typeof product.name === 'string' ? product.name : null,
    image: typeof image === 'string' ? image : image?.url || null,
    price,
    inStock: avail ? !/OutOfStock|SoldOut|Discontinued/i.test(avail) : undefined,
  };
}

function fromMeta($) {
  const m = (p) => $(`meta[property="${p}"]`).attr('content') || $(`meta[name="${p}"]`).attr('content');
  return {
    title: m('og:title') || $('title').first().text() || null,
    image: m('og:image') || null,
    price: toNumber(m('product:price:amount') || m('og:price:amount') || m('twitter:data1')),
  };
}

export function parseProduct(platform, html) {
  const $ = cheerio.load(html);
  const text = $.root().text().slice(0, 4000);

  if (platform === 'amazon' && /enter the characters you see below|automated access|api-services-support@amazon/i.test(html)) {
    throw new Error('Blocked by Amazon (bot check). Use FETCH_PROXY_TEMPLATE with an India proxy.');
  }
  if (/access denied|request blocked|are you a robot|captcha/i.test(text) && !$('script[type="application/ld+json"]').length) {
    throw new Error(`Blocked by ${platform} (bot check)`);
  }

  const sel = SELECTORS[platform] || {};
  const ld = fromJsonLd($);
  const meta = fromMeta($);

  const price = ld.price ?? toNumber(first($, sel.price)) ?? meta.price;
  let mrp = toNumber(first($, sel.mrp));
  if (mrp && price && mrp <= price) mrp = null;

  const title = (ld.title || first($, sel.title) || meta.title || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const image = ld.image || first($, sel.image, 'src') || first($, sel.image, 'data-old-hires') || meta.image || '';

  if (!price) {
    throw new Error(`Could not read price on ${platform} page (layout changed or login/location required)`);
  }
  return { title, image, price, mrp, inStock: ld.inStock !== false };
}
