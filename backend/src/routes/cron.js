import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { runCheckCycle, isCycleRunning } from '../services/checker.js';

const router = Router();

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Called by GitHub Actions (or any external cron) every ~10 minutes.
// Replies immediately and processes in the background so Render's request timeout is not hit.
router.post('/run', (req, res) => {
  if (!safeEqual(req.headers['x-cron-secret'], config.cronSecret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (isCycleRunning()) return res.status(202).json({ status: 'already-running' });
  runCheckCycle().catch((e) => console.error('[cron] cycle failed:', e));
  res.status(202).json({ status: 'started' });
});

export default router;
