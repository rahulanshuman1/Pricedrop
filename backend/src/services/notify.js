import webpush from 'web-push';
import admin from 'firebase-admin';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { PLATFORM_LABELS } from '../fetchers/platforms.js';

let webPushReady = false;
let fcmReady = false;

function initWebPush() {
  if (webPushReady || !config.vapid.publicKey || !config.vapid.privateKey) return webPushReady;
  webpush.setVapidDetails(config.vapid.subject, config.vapid.publicKey, config.vapid.privateKey);
  webPushReady = true;
  return true;
}

function initFcm() {
  if (fcmReady || !config.firebaseJson) return fcmReady;
  try {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(config.firebaseJson)) });
    fcmReady = true;
  } catch (e) {
    console.error('[notify] Firebase init failed:', e.message);
  }
  return fcmReady;
}

export const pushStatus = () => ({ webPush: initWebPush(), fcm: initFcm() });

const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const clip = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || 'Item');

export function buildPayload(drop) {
  const label = PLATFORM_LABELS[drop.platform] || drop.platform;
  return {
    title: `${label}: ${Math.round(drop.percent)}% price drop`,
    body: `${clip(drop.title, 70)} — ${inr(drop.oldPrice)} → ${inr(drop.newPrice)}`,
    url: drop.url,
    platform: drop.platform,
    dropId: String(drop._id),
  };
}

export async function sendToUser(user, payload) {
  const results = { fcm: 0, web: 0 };

  if (user.fcmTokens?.length && initFcm()) {
    try {
      const resp = await admin.messaging().sendEachForMulticast({
        tokens: user.fcmTokens,
        notification: { title: payload.title, body: payload.body },
        data: { url: payload.url, platform: payload.platform, dropId: payload.dropId || '' },
        android: { priority: 'high' },
      });
      const dead = [];
      resp.responses.forEach((r, i) => {
        if (r.success) results.fcm += 1;
        else if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(r.error?.code || '')) {
          dead.push(user.fcmTokens[i]);
        }
      });
      if (dead.length) await User.updateOne({ _id: user._id }, { $pull: { fcmTokens: { $in: dead } } });
    } catch (e) {
      console.error('[notify] FCM error:', e.message);
    }
  }

  if (user.webPush?.length && initWebPush()) {
    await Promise.all(
      user.webPush.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 60 * 60 * 24 });
          results.web += 1;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) {
            await User.updateOne({ _id: user._id }, { $pull: { webPush: { endpoint: sub.endpoint } } });
          } else {
            console.error('[notify] web-push error:', e.statusCode || e.message);
          }
        }
      })
    );
  }
  return results;
}

export async function notifyDrop(user, drop) {
  if (!user?.prefs?.notify) return { fcm: 0, web: 0 };
  return sendToUser(user, buildPayload(drop));
}
