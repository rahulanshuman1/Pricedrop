import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

const publicUser = (u) => ({
  id: u._id,
  email: u.email,
  name: u.name,
  prefs: u.prefs,
  location:
    u.location?.lat != null
      ? { lat: u.location.lat, lng: u.location.lng, pincode: u.location.pincode, city: u.location.city, label: u.location.label }
      : null,
  push: { native: u.fcmTokens.length, web: u.webPush.length },
});

router.post('/register', limiter, async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};
    if (!/^\S+@\S+\.\S+$/.test(email || '')) return res.status(400).json({ error: 'Enter a valid email' });
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (await User.exists({ email: email.toLowerCase() })) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const user = await User.create({
      email,
      name: String(name || '').slice(0, 60),
      passwordHash: await bcrypt.hash(password, 11),
    });
    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

router.post('/login', limiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: String(email || '').toLowerCase() });
    const ok = user && (await bcrypt.compare(String(password || ''), user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Incorrect email or password' });
    res.json({ token: signToken(user._id), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    res.json({ user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

router.patch('/prefs', requireAuth, async (req, res, next) => {
  try {
    const { minDropPercent, notify } = req.body || {};
    const set = {};
    if (minDropPercent !== undefined) {
      const n = Number(minDropPercent);
      if (!Number.isFinite(n) || n < 0 || n > 90) return res.status(400).json({ error: 'minDropPercent must be 0-90' });
      set['prefs.minDropPercent'] = n;
    }
    if (typeof notify === 'boolean') set['prefs.notify'] = notify;
    const user = await User.findByIdAndUpdate(req.userId, { $set: set }, { new: true });
    res.json({ user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

// Quick-commerce prices depend on the delivery area.
const LOCATION_SENSITIVE = ['zepto', 'blinkit', 'instamart', 'bigbasket', 'swiggy_food'];

router.patch('/location', requireAuth, async (req, res, next) => {
  try {
    const { lat, lng, pincode, city, label } = req.body || {};
    const la = Number(lat);
    const ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }
    if (pincode && !/^\d{6}$/.test(String(pincode))) return res.status(400).json({ error: 'Pincode must be 6 digits' });

    const before = await User.findById(req.userId);
    const prev = before?.location;
    const moved = prev?.lat == null || Math.abs(prev.lat - la) > 0.01 || Math.abs(prev.lng - ln) > 0.01;

    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        $set: {
          location: {
            lat: la,
            lng: ln,
            pincode: pincode ? String(pincode) : '',
            city: String(city || '').slice(0, 80),
            label: String(label || '').slice(0, 200),
            updatedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    // Prices in a new area are a new baseline, not a "drop": reset so no false alerts fire.
    if (moved) {
      await Product.updateMany(
        { user: req.userId, platform: { $in: LOCATION_SENSITIVE } },
        { $set: { currentPrice: null, history: [], nextCheckAt: new Date(), lastError: null, failCount: 0 } }
      );
    }
    res.json({ user: publicUser(user), baselineReset: moved });
  } catch (e) {
    next(e);
  }
});

export default router;
