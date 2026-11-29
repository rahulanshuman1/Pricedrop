import { Router } from 'express';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { config } from '../config.js';
import { sendToUser, pushStatus } from '../services/notify.js';

const router = Router();

// Public: browser needs this to subscribe to web push
router.get('/vapid', (_req, res) => {
  if (!config.vapid.publicKey) return res.status(503).json({ error: 'Web push is not configured on the server' });
  res.json({ publicKey: config.vapid.publicKey });
});

router.use(requireAuth);

router.post('/fcm', async (req, res, next) => {
  try {
    const token = String(req.body?.token || '');
    if (token.length < 20 || token.length > 4096) return res.status(400).json({ error: 'Invalid token' });
    await User.updateMany({ fcmTokens: token, _id: { $ne: req.userId } }, { $pull: { fcmTokens: token } });
    await User.updateOne({ _id: req.userId }, { $addToSet: { fcmTokens: token } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.delete('/fcm', async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.userId }, { $pull: { fcmTokens: String(req.body?.token || '') } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.post('/webpush', async (req, res, next) => {
  try {
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return res.status(400).json({ error: 'Invalid subscription' });
    }
    await User.updateOne({ _id: req.userId }, { $pull: { webPush: { endpoint: sub.endpoint } } });
    await User.updateOne(
      { _id: req.userId },
      { $push: { webPush: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } } }
    );
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.get('/status', (_req, res) => res.json(pushStatus()));

router.post('/test', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    const result = await sendToUser(user, {
      title: 'PriceDrop test notification',
      body: 'Notifications are working. You will be alerted when prices fall.',
      url: '/',
      platform: 'test',
      dropId: '',
    });
    res.json({ sent: result, devices: { native: user.fcmTokens.length, web: user.webPush.length } });
  } catch (e) {
    next(e);
  }
});

export default router;
