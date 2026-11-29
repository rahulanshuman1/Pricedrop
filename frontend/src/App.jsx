import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, getToken } from './api';
import { resumePush } from './push';
import { detectLocation } from './location';
import Background from './components/Background';
import Auth from './components/Auth';
import Drops from './components/Drops';
import Watchlist from './components/Watchlist';
import Deals from './components/Deals';
import Settings from './components/Settings';

const NAV = [
  { key: 'drops', label: 'Drops', icon: '📉' },
  { key: 'deals', label: 'Below MRP', icon: '🏷️' },
  { key: 'watch', label: 'Watchlist', icon: '🔗' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

const ASKED_KEY = 'pricedrop.locationAsked';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(Boolean(getToken()));
  const [view, setView] = useState('drops');
  const [toastMsg, setToastMsg] = useState('');
  const [unseen, setUnseen] = useState(0);

  const toast = useCallback((m) => {
    setToastMsg(m);
    setTimeout(() => setToastMsg((cur) => (cur === m ? '' : cur)), 4200);
  }, []);

  const onSummary = useCallback((s) => setUnseen(s?.unseen || 0), []);

  useEffect(() => {
    if (!getToken()) return;
    api
      .get('/auth/me')
      .then(({ user: u }) => setUser(u))
      .catch(() => {})
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('pricedrop:logout', out);
    return () => window.removeEventListener('pricedrop:logout', out);
  }, []);

  const onForeground = useCallback((n) => toast(n?.title ? `${n.title}` : 'New price drop'), [toast]);

  useEffect(() => {
    if (user) resumePush(onForeground);
  }, [user?.id, onForeground]); // eslint-disable-line react-hooks/exhaustive-deps

  // Use the current location by default: ask once, right after sign-in.
  useEffect(() => {
    if (!user || user.location) return;
    let asked = false;
    try {
      asked = localStorage.getItem(ASKED_KEY) === '1';
    } catch {
      /* ignore */
    }
    if (asked) return;
    try {
      localStorage.setItem(ASKED_KEY, '1');
    } catch {
      /* ignore */
    }
    (async () => {
      try {
        const loc = await detectLocation();
        const { user: u } = await api.patch('/auth/location', loc);
        setUser(u);
        toast(`📍 Using your current location${loc.city ? `: ${loc.city}` : ''}`);
      } catch (e) {
        toast(`${e.message}. You can set your pincode in Settings.`);
      }
    })();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loc = user?.location;
  const locText = loc ? [loc.city, loc.pincode].filter(Boolean).join(' · ') || 'Location set' : 'Set location';

  return (
    <>
      <Background />
      {booting ? (
        <div className="boot"><motion.div className="spinner" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} /></div>
      ) : !user ? (
        <Auth onAuthed={setUser} />
      ) : (
        <div className="shell">
          <header className="topbar">
            <div className="row gap center-y">
              <div className="logo-sm">
                <svg viewBox="0 0 48 48" width="20" height="20" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 14 L20 26 L27 19 L40 32" /><path d="M40 24 V32 H32" /></svg>
              </div>
              <span className="brand sm">PriceDrop</span>
            </div>
            <div className="row gap center-y">
              <motion.button className={`loc-chip ${loc ? '' : 'warn'}`} onClick={() => setView('settings')} whileTap={{ scale: 0.95 }} aria-label="Delivery location">
                <span>📍</span>
                <span className="loc-text">{locText}</span>
              </motion.button>
              <motion.button className="bell" onClick={() => setView('drops')} whileTap={{ scale: 0.9 }} aria-label="Unseen drops">
                🔔
                <AnimatePresence>
                  {unseen > 0 && (
                    <motion.span className="bell-badge" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                      {unseen > 99 ? '99+' : unseen}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </header>

          <main className="main">
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
              >
                {view === 'drops' && <Drops toast={toast} onSummary={onSummary} />}
                {view === 'deals' && <Deals toast={toast} />}
                {view === 'watch' && <Watchlist toast={toast} />}
                {view === 'settings' && <Settings user={user} setUser={setUser} toast={toast} onForeground={onForeground} />}
              </motion.div>
            </AnimatePresence>
          </main>

          <nav className="nav glass">
            {NAV.map((n) => (
              <button key={n.key} className={view === n.key ? 'on' : ''} onClick={() => setView(n.key)}>
                {view === n.key && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                <span className="nav-icon">{n.icon}</span>
                <span className="nav-label">{n.label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      <AnimatePresence>
        {toastMsg && (
          <motion.div className="toast glass" initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }}>
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
