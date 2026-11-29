import { Router } from 'express';
import mongoose from 'mongoose';
import { Drop } from '../models/Drop.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const view = (d) => ({
  id: d._id,
  platform: d.platform,
  title: d.title,
  image: d.image,
  url: d.url,
  oldPrice: d.oldPrice,
  newPrice: d.newPrice,
  mrp: d.mrp,
  percent: d.percent,
  reason: d.reason,
  seen: d.seen,
  createdAt: d.createdAt,
});

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = { user: new mongoose.Types.ObjectId(req.userId) };
    if (req.query.platform && req.query.platform !== 'all') filter.platform = String(req.query.platform);
    const [items, total] = await Promise.all([
      Drop.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Drop.countDocuments(filter),
    ]);
    res.json({ items: items.map(view), total, page, hasMore: page * limit < total });
  } catch (e) {
    next(e);
  }
});

router.get('/summary', async (req, res, next) => {
  try {
    const rows = await Drop.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(req.userId) } },
      {
        $group: {
          _id: '$platform',
          total: { $sum: 1 },
          unseen: { $sum: { $cond: ['$seen', 0, 1] } },
          bestPercent: { $max: '$percent' },
        },
      },
    ]);
    const platforms = {};
    let total = 0;
    let unseen = 0;
    for (const r of rows) {
      platforms[r._id] = { total: r.total, unseen: r.unseen, bestPercent: r.bestPercent };
      total += r.total;
      unseen += r.unseen;
    }
    res.json({ platforms, total, unseen });
  } catch (e) {
    next(e);
  }
});

router.post('/seen', async (req, res, next) => {
  try {
    const filter = { user: req.userId, seen: false };
    if (req.body?.platform && req.body.platform !== 'all') filter.platform = String(req.body.platform);
    const r = await Drop.updateMany(filter, { $set: { seen: true } });
    res.json({ updated: r.modifiedCount });
  } catch (e) {
    next(e);
  }
});

router.patch('/:id/seen', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found' });
    await Drop.updateOne({ _id: req.params.id, user: req.userId }, { $set: { seen: true } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found' });
    await Drop.deleteOne({ _id: req.params.id, user: req.userId });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
