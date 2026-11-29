import { Capacitor } from '@capacitor/core';
import { api } from './api';

export const isNative = () => Capacitor.isNativePlatform();

const urlBase64ToUint8Array = (b64) => {
  const padding = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

export function registerServiceWorker() {
  if (!isNative() && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

export const pushSupported = () => isNative() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);

export function pushPermission() {
  if (isNative()) return 'native';
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

let nativeListenersAttached = false;

async function enableNative(onForeground) {
  const { PushNotifications } = await import('@capacitor/push-notifications');
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === 'prompt') perm = await PushNotifications.requestPermissions();
  if (perm.receive !== 'granted') throw new Error('Notification permission was denied. Enable it in Android settings.');

  if (!nativeListenersAttached) {
    nativeListenersAttached = true;
    await PushNotifications.addListener('registration', (t) => api.post('/devices/fcm', { token: t.value }).catch(() => {}));
    await PushNotifications.addListener('registrationError', (e) => console.error('FCM registration error', e));
    await PushNotifications.addListener('pushNotificationReceived', (n) => onForeground?.(n));
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
      const url = a.notification?.data?.url;
      if (url && /^https?:\/\//.test(url)) window.open(url, '_blank', 'noopener');
    });
  }
  await PushNotifications.register();
}

async function enableWeb() {
  if (!pushSupported()) throw new Error('This browser does not support push notifications.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notification permission was denied in the browser.');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { publicKey } = await api.get('/devices/vapid');
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
  await api.post('/devices/webpush', { subscription: sub.toJSON() });
}

export async function enablePush(onForeground) {
  if (isNative()) return enableNative(onForeground);
  return enableWeb();
}

/** Re-register silently on app start if permission was already granted. */
export async function resumePush(onForeground) {
  try {
    if (isNative()) {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      const perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'granted') await enableNative(onForeground);
    } else if (pushSupported() && Notification.permission === 'granted') {
      await enableWeb();
    }
  } catch {
    /* non-fatal */
  }
}
