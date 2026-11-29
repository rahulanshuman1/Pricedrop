import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validateProductUrl } from '../fetchers/platforms.js';
import { checkProduct } from '../services/checker.js';
import { config } from '../config.js';

const router = Router();
router.use(requireAuth);

const checkLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  keyGenerator: (req) => req.userId,
  standardHeaders: true,
  legacyHeaders: false,
});

const view = (p) => ({
  id: p._id,
  url: p.url,
  platform: p.platform,
  title: p.title,
  image: p.image,
  currentPrice: p.currentPrice,
  mrp: p.mrp,
  inStock: p.inStock,
  targetPrice: p.targetPrice,
  checkIntervalMin: p.checkIntervalMin,
  lastCheckedAt: p.lastCheckedAt,
  lastError: p.lastError,
  active: p.active,
  history: (p.history || []).slice(-40),
  createdAt: p.createdAt,
});

const parseTarget = (v) => {
  if (v === null || v === '' || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

const parseInterval = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1440, Math.max(15, Math.round(n))) : undefined;
};

router.get('/', async (req, res, next) => {
  try {
    const filter = { user: req.userId };
    if (req.query.platform) filter.platform = String(req.query.platform);
    const items = await Product.find(filter).sort({ createdAt: -1 });
    res.json({ items: items.map(view) });
  } catch (e) {
    next(e);
  }
});

// Tracked items currently priced below their MRP, biggest discount first.
router.get('/deals', async (req, res, next) => {
  try {
    const minDiscount = Math.max(0, Math.min(95, Number(req.query.minDiscount) || 0));
    const base = { user: req.userId, currentPrice: { $ne: null } };
    if (req.query.platform && req.query.platform !== 'all') base.platform = String(req.query.platform);

    const [withMrp, noMrp] = await Promise.all([
      Product.find({ ...base, mrp: { $ne: null }, $expr: { $lt: ['$currentPrice', '$mrp'] } }),
      Product.countDocuments({ ...base, mrp: null }),
    ]);

    const items = withMrp
      .map((p) => {
        const prices = (p.history || []).map((h) => h.price);
        const lowest = prices.length ? Math.min(...prices) : p.currentPrice;
        return {
          ...view(p),
          discountPercent: Math.round(((p.mrp - p.currentPrice) / p.mrp) * 1000) / 10,
          saving: Math.round((p.mrp - p.currentPrice) * 100) / 100,
          lowestSeen: lowest,
          atLowest: prices.length >= 2 && p.currentPrice <= lowest,
        };
      })
      .filter((i) => i.discountPercent >= minDiscount && i.inStock !== false)
      .sort((a, b) => b.discountPercent - a.discountPercent);

    res.json({ items, noMrp });
  } catch (e) {
    next(e);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { url, targetPrice, checkIntervalMin } = req.body || {};
    const check = validateProductUrl(url);
    if (!check.ok) return res.status(400).json({ error: check.error });
    const { platform, url: parsed } = check;
    const target = parseTarget(targetPrice);
    if (target === undefined) return res.status(400).json({ error: 'Target price must be a positive number' });

    if ((await Product.countDocuments({ user: req.userId })) >= config.maxProductsPerUser) {
      return res.status(403).json({ error: `Limit of ${config.maxProductsPerUser} tracked items reached` });
    }
    const cleanUrl = parsed.toString();
    if (await Product.exists({ user: req.userId, url: cleanUrl })) {
      return res.status(409).json({ error: 'You are already tracking this link' });
    }

    const product = await Product.create({
      user: req.userId,
      url: cleanUrl,
      platform,
      targetPrice: target,
      checkIntervalMin: parseInterval(checkIntervalMin) ?? 60,
    });
    const user = await User.findById(req.userId);
    await checkProduct(product, user); // first read establishes the baseline price
    res.status(201).json({ item: view(product) });
  } catch (e) {
    next(e);
  }
});

const getOwned = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: 'Not found' });
    return null;
  }
  const p = await Product.findOne({ _id: req.params.id, user: req.userId });
  if (!p) res.status(404).json({ error: 'Not found' });
  return p;
};

router.patch('/:id', async (req, res, next) => {
  try {
    const p = await getOwned(req, res);
    if (!p) return;
    const { targetPrice, checkIntervalMin, active } = req.body || {};
    if (targetPrice !== undefined) {
      const t = parseTarget(targetPrice);
      if (t === undefined) return res.status(400).json({ error: 'Target price must be a positive number' });
      p.targetPrice = t;
    }
    if (checkIntervalMin !== undefined) p.checkIntervalMin = parseInterval(checkIntervalMin) ?? p.checkIntervalMin;
    if (typeof active === 'boolean') {
      p.active = active;
      if (active) p.nextCheckAt = new Date();
    }
    await p.save();
    res.json({ item: view(p) });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/check', checkLimiter, async (req, res, next) => {
  try {
    const p = await getOwned(req, res);
    if (!p) return;
    const user = await User.findById(req.userId);
    const result = await checkProduct(p, user);
    res.json({ item: view(p), result: { ok: result.ok, error: result.error, dropped: Boolean(result.drop) } });
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const p = await getOwned(req, res);
    if (!p) return;
    await p.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
