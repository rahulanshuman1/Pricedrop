import { useState } from 'react';
import { motion } from 'framer-motion';
import { api, setToken } from '../api';
import { enablePush, isNative, pushPermission, pushSupported } from '../push';
import { detectLocation, geocodePincode } from '../location';

export default function Settings({ user, setUser, toast, onForeground }) {
  const [busy, setBusy] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [pct, setPct] = useState(user.prefs?.minDropPercent ?? 2);
  const permission = pushPermission();
  const deviceCount = (user.push?.native || 0) + (user.push?.web || 0);
  const loc = user.location;

  async function turnOn() {
    setBusy(true);
    try {
      await enablePush(onForeground);
      const { user: u } = await api.get('/auth/me');
      setUser(u);
      toast('Notifications enabled on this device');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    try {
      const r = await api.post('/devices/test');
      const sent = r.sent.fcm + r.sent.web;
      toast(sent ? 'Test notification sent' : r.devices.native + r.devices.web === 0 ? 'No device registered yet — enable notifications first' : 'Server could not deliver — check VAPID / Firebase keys');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveLocation(next, msg) {
    const { user: u, baselineReset } = await api.patch('/auth/location', next);
    setUser(u);
    toast(baselineReset ? `${msg} Prices for this area are being re-read.` : msg);
  }

  async function useCurrent() {
    setLocBusy(true);
    try {
      const next = await detectLocation();
      await saveLocation(next, `📍 Location set${next.city ? `: ${next.city}` : ''}.`);
    } catch (e) {
      toast(e.message);
    } finally {
      setLocBusy(false);
    }
  }

  async function usePincode(e) {
    e.preventDefault();
    setLocBusy(true);
    try {
      const next = await geocodePincode(pin.trim());
      await saveLocation(next, `📍 Location set: ${next.city || next.pincode}.`);
      setPin('');
    } catch (err) {
      toast(err.message);
    } finally {
      setLocBusy(false);
    }
  }

  async function savePrefs(patch) {
    try {
      const { user: u } = await api.patch('/auth/prefs', patch);
      setUser(u);
    } catch (e) {
      toast(e.message);
    }
  }

  const logout = () => {
    setToken(null);
    window.dispatchEvent(new Event('pricedrop:logout'));
  };

  return (
    <section>
      <h2 className="h2">Settings</h2>

      <motion.div className="glass panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <h3>Delivery location</h3>
        <p className="muted small">
          Zepto, Blinkit, Instamart and BigBasket show different prices and stock per area, so we price items for this location.
          Changing it re-reads those items, so you won&apos;t get false drop alerts.
        </p>
        <div className="loc-now">
          <span>📍</span>
          <div>
            <strong>{loc ? [loc.city, loc.pincode].filter(Boolean).join(' · ') || 'Location set' : 'Not set'}</strong>
            {loc?.label && <div className="muted small loc-label">{loc.label}</div>}
          </div>
        </div>
        <div className="row gap wrap">
          <button className="btn primary" disabled={locBusy} onClick={useCurrent}>
            {locBusy ? 'Locating…' : loc ? 'Refresh current location' : 'Use my current location'}
          </button>
        </div>
        <form className="row gap wrap" onSubmit={usePincode}>
          <input className="input" inputMode="numeric" maxLength={6} placeholder="Or enter a 6-digit pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          <button className="btn ghost" disabled={locBusy || pin.length !== 6}>Set pincode</button>
        </form>
      </motion.div>

      <motion.div className="glass panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
        <h3>Notifications</h3>
        <p className="muted small">
          {isNative() ? 'Android push via Firebase.' : 'Browser push (works on Chrome/Edge/Firefox; install the PWA on iOS 16.4+).'}
          {' '}Devices registered: {deviceCount}.
        </p>
        <div className="row gap wrap">
          {pushSupported() ? (
            <button className="btn primary" disabled={busy} onClick={turnOn}>
              {permission === 'granted' || isNative() ? 'Register / refresh this device' : 'Enable notifications'}
            </button>
          ) : (
            <span className="error small">This browser does not support push.</span>
          )}
          <button className="btn ghost" disabled={busy} onClick={test}>Send test</button>
        </div>
        <label className="switch-row">
          <span>Send me drop alerts</span>
          <input type="checkbox" checked={user.prefs?.notify !== false} onChange={(e) => savePrefs({ notify: e.target.checked })} />
        </label>
      </motion.div>

      <motion.div className="glass panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
        <h3>Minimum drop to alert</h3>
        <p className="muted small">Ignore tiny changes. A target price you set on an item always alerts.</p>
        <div className="row gap">
          <input type="range" min="0" max="50" step="1" value={pct} onChange={(e) => setPct(Number(e.target.value))} onPointerUp={() => savePrefs({ minDropPercent: pct })} onKeyUp={() => savePrefs({ minDropPercent: pct })} className="range" />
          <strong className="pct">{pct}%</strong>
        </div>
      </motion.div>

      <motion.div className="glass panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
        <h3>Account</h3>
        <p className="muted small">{user.name ? `${user.name} · ` : ''}{user.email}</p>
        <button className="btn ghost danger" onClick={logout}>Sign out</button>
      </motion.div>
    </section>
  );
}
