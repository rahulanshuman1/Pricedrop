import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, setToken } from '../api';

export default function Auth({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = mode === 'login' ? { email: form.email, password: form.password } : form;
      const { token, user } = await api.post(`/auth/${mode === 'login' ? 'login' : 'register'}`, body);
      setToken(token);
      onAuthed(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <motion.div
        className="auth-card glass"
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 16 }}
      >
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
        <p className="muted center">Track Amazon, Flipkart, BigBasket, Zepto, Blinkit &amp; Swiggy. Get pinged the moment prices fall.</p>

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
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
