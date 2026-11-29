import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, setToken } from '../api';
import Boy from './Boy';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function Auth({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [still] = useState(reduceMotion);
  const [phase, setPhase] = useState(still ? 'stand' : 'pull');
  const [mood, setMood] = useState('idle');
  const [cardH, setCardH] = useState(0);
  const cardRef = useRef(null);

  const W = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const [pullX] = useState(() => {
    const left = (W - Math.min(440, W - 36)) / 2;
    return -Math.round(Math.min(92, Math.max(10, left)));
  });

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;
    const update = () => setCardH(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== 'hop') return undefined;
    const t = setTimeout(() => setPhase('stand'), 750);
    return () => clearTimeout(t);
  }, [phase]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setMood('wait');
    try {
      const body = mode === 'login' ? { email: form.email, password: form.password } : form;
      const { token, user } = await api.post(`/auth/${mode === 'login' ? 'login' : 'register'}`, body);
      setToken(token);
      setMood('happy'); // boy jumps for joy, then we enter the app
      await wait(1900);
      onAuthed(user);
    } catch (err) {
      setError(err.message);
      setMood('sad');
      setBusy(false);
      await wait(1800);
      setMood('idle');
    }
  }

  const ropeLeft = pullX + 64;
  const ropeWidth = -ropeLeft + 10;

  return (
    <div className="auth-wrap">
      <motion.div
        className="auth-group"
        initial={{ x: still ? 0 : W }}
        animate={{ x: still ? 0 : [W, W * 0.62, W * 0.56, W * 0.18, W * 0.12, 0] }}
        transition={{ duration: 2.6, times: [0, 0.3, 0.38, 0.7, 0.78, 1], ease: 'easeInOut' }}
        onAnimationComplete={() => setPhase((p) => (p === 'pull' ? 'hop' : p))}
      >
        <Boy phase={phase} mood={mood} cardHeight={cardH} pullX={pullX} />
        {phase === 'pull' && ropeWidth > 16 && (
          <div className="rope" style={{ left: ropeLeft, width: ropeWidth }} />
        )}

        <div ref={cardRef} className="auth-card glass">
          <motion.div
            className="logo-mark"
            animate={{ rotate: [0, -6, 6, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 14 L20 26 L27 19 L40 32" />
              <path d="M40 24 V32 H32" />
            </svg>
          </motion.div>
          <h1 className="brand">PriceDrop</h1>
          <p className="muted center-text">Track Amazon, Flipkart, BigBasket, Zepto, Blinkit &amp; Swiggy. Get pinged the moment prices fall.</p>

          <div className="seg">
            {['login', 'register'].map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setError(''); }} type="button">
                {mode === m && <motion.span layoutId="seg-pill" className="seg-pill" />}
                <span>{m === 'login' ? 'Sign in' : 'Create account'}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="stack">
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <motion.input
                  key="name"
                  className="input"
                  placeholder="Your name"
                  value={form.name}
                  onChange={set('name')}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 48 }}
                  exit={{ opacity: 0, height: 0 }}
                  autoComplete="name"
                />
              )}
            </AnimatePresence>
            <input className="input" type="email" placeholder="Email" value={form.email} onChange={set('email')} required autoComplete="email" />
            <input
              className="input"
              type="password"
              placeholder="Password (min 8 characters)"
              value={form.password}
              onChange={set('password')}
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <AnimatePresence>
              {error && (
                <motion.div className="error" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
            <motion.button className="btn primary" disabled={busy} whileTap={{ scale: 0.97 }}>
              {mood === 'happy' ? 'Welcome! 🎉' : busy ? 'Signing you in…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
