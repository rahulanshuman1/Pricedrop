import { Product } from '../models/Product.js';
import { Drop } from '../models/Drop.js';
import { User } from '../models/User.js';
import { fetchProduct } from '../fetchers/index.js';
import { notifyDrop } from './notify.js';

const HISTORY_CAP = 300;
const MAX_BACKOFF_MIN = 24 * 60;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function scheduleNext(product, failed) {
  const base = product.checkIntervalMin || 60;
  const minutes = failed ? Math.min(base * 2 ** Math.min(product.failCount, 6), MAX_BACKOFF_MIN) : base;
  // jitter +-10% so requests do not all land together
  const jitter = minutes * (0.9 + Math.random() * 0.2);
  product.nextCheckAt = new Date(Date.now() + jitter * 60 * 1000);
}

/**
 * Fetch the latest price for one product, record history, and create/notify a Drop when it fell.
 * `fetcher` lets a run share one network request between users tracking the same URL.
 */
export async function checkProduct(product, user, fetcher = fetchProduct) {
  const now = new Date();
  try {
    const data = await fetcher(product.url, user?.location);
    const prev = product.currentPrice;

    if (data.title) product.title = data.title;
    if (data.image) product.image = data.image;
    product.mrp = data.mrp ?? product.mrp;
    product.inStock = data.inStock;
    product.currentPrice = data.price;
    product.lastCheckedAt = now;
    product.lastError = null;
    product.failCount = 0;

    if (prev === null || prev !== data.price) {
      product.history.push({ price: data.price, at: now });
      if (product.history.length > HISTORY_CAP) product.history.splice(0, product.history.length - HISTORY_CAP);
    }

    let drop = null;
    if (prev && data.price < prev && data.inStock) {
      const percent = ((prev - data.price) / prev) * 100;
      const hitTarget = product.targetPrice && data.price <= product.targetPrice;
      const minPct = user?.prefs?.minDropPercent ?? 2;
      if (percent >= minPct || hitTarget) {
        drop = await Drop.create({
          user: product.user,
          product: product._id,
          platform: product.platform,
          title: product.title,
          image: product.image,
          url: product.url,
          oldPrice: prev,
          newPrice: data.price,
          mrp: product.mrp,
          percent: Math.round(percent * 10) / 10,
          reason: hitTarget && percent < minPct ? 'target' : 'drop',
        });
      }
    }

    scheduleNext(product, false);
    await product.save();
    if (drop && user) await notifyDrop(user, drop);
    return { ok: true, drop };
  } catch (e) {
    product.failCount += 1;
    product.lastError = String(e.message || e).slice(0, 300);
    product.lastCheckedAt = now;
    scheduleNext(product, true);
    await product.save();
    return { ok: false, error: product.lastError };
  }
}

let running = false;
export const isCycleRunning = () => running;

/** Process every active product whose nextCheckAt has passed. */
export async function runCheckCycle({ batchSize = 150, concurrency = 4 } = {}) {
  if (running) return { skipped: true };
  running = true;
  const stats = { checked: 0, drops: 0, failed: 0 };
  try {
    const due = await Product.find({ active: true, nextCheckAt: { $lte: new Date() } })
      .sort({ nextCheckAt: 1 })
      .limit(batchSize);
    if (!due.length) return stats;

    const users = new Map(
      (await User.find({ _id: { $in: [...new Set(due.map((p) => String(p.user)))] } })).map((u) => [String(u._id), u])
    );

    // one network fetch per distinct URL + delivery area per cycle
    const cache = new Map();
    const cachedFetch = (url, loc) => {
      const key = `${url}|${loc?.lat?.toFixed?.(2)}|${loc?.lng?.toFixed?.(2)}`;
      if (!cache.has(key)) cache.set(key, fetchProduct(url, loc));
      return cache.get(key);
    };

    const queue = [...due];
    const worker = async () => {
      while (queue.length) {
        const product = queue.shift();
        const res = await checkProduct(product, users.get(String(product.user)), cachedFetch);
        stats.checked += 1;
        if (!res.ok) stats.failed += 1;
        if (res.drop) stats.drops += 1;
        await sleep(400 + Math.random() * 800);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    console.log('[cycle] done', stats);
    return stats;
  } finally {
    running = false;
  }
}
