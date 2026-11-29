import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../api';
import { PLATFORM_MAP } from '../platforms';
import { inr, timeAgo } from '../format';

function Sparkline({ history, color }) {
  const pts = (history || []).map((h) => h.price);
  if (pts.length < 2) return <div className="spark-empty muted small">Collecting history…</div>;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const w = 120;
  const h = 36;
  const d = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / (pts.length - 1)) * w},${max === min ? h / 2 : h - ((p - min) / (max - min)) * (h - 6) - 3}`)
    .join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <motion.path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: 'easeOut' }} />
    </svg>
  );
}

const prettyUrl = (u) => {
  try {
    const x = new URL(u);
    return `${x.hostname.replace('www.', '')}${x.pathname}`.slice(0, 60);
  } catch {
    return u;
  }
};

const INTERVALS = [
  { v: 30, l: 'Every 30 min' },
  { v: 60, l: 'Every hour' },
  { v: 180, l: 'Every 3 hours' },
  { v: 720, l: 'Twice a day' },
];

export default function Watchlist({ toast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState('');
  const [target, setTarget] = useState('');
  const [interval, setIntervalMin] = useState(60);
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState(null);

  const load = useCallback(async () => {
    try {
      const { items: list } = await api.get('/products');
      setItems(list);
    } catch (e) {
      toast(e.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e) {
    e.preventDefault();
    setAdding(true);
    try {
      const { item } = await api.post('/products', {
        url: url.trim(),
        targetPrice: target || null,
        checkIntervalMin: interval,
      });
      setItems((l) => [item, ...l]);
      setUrl('');
      setTarget('');
      toast(item.lastError ? 'Added, but the first price read failed — will retry automatically' : `Tracking at ${inr(item.currentPrice)}`);
    } catch (err) {
      toast(err.message);
    } finally {
      setAdding(false);
    }
  }

  async function checkNow(p) {
    setChecking(p.id);
    try {
      const { item, result } = await api.post(`/products/${p.id}/check`);
      setItems((l) => l.map((x) => (x.id === p.id ? item : x)));
      toast(result.ok ? (result.dropped ? '🎉 Price dropped!' : 'Price checked') : result.error);
    } catch (e) {
      toast(e.message);
    } finally {
      setChecking(null);
    }
  }

  async function toggle(p) {
    try {
      const { item } = await api.patch(`/products/${p.id}`, { active: !p.active });
      setItems((l) => l.map((x) => (x.id === p.id ? item : x)));
    } catch (e) {
      toast(e.message);
    }
  }

  async function remove(p) {
    setItems((l) => l.filter((x) => x.id !== p.id));
    try {
      await api.del(`/products/${p.id}`);
    } catch (e) {
      toast(e.message);
      load();
    }
  }

  return (
    <section>
      <h2 className="h2">Watchlist</h2>
      <p className="muted small">Paste any product, grocery or dish link. We check it on a schedule and alert you on drops.</p>

      <form className="glass add-form" onSubmit={add}>
        <input className="input" type="url" required placeholder="Paste product link (amazon.in, flipkart.com, zepto.com …)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <div className="row gap wrap">
          <input className="input" type="number" min="1" step="any" placeholder="Target price ₹ (optional)" value={target} onChange={(e) => setTarget(e.target.value)} />
          <select className="input" value={interval} onChange={(e) => setIntervalMin(Number(e.target.value))}>
            {INTERVALS.map((i) => <option key={i.v} value={i.v}>{i.l}</option>)}
          </select>
          <motion.button className="btn primary" disabled={adding} whileTap={{ scale: 0.96 }}>
            {adding ? 'Reading price…' : '＋ Track'}
          </motion.button>
        </div>
      </form>

      {loading ? (
        <div className="grid"><div className="card glass skeleton" /></div>
      ) : items.length === 0 ? (
        <div className="empty glass"><div className="empty-art">🔗</div><h3>Nothing tracked yet</h3><p className="muted">Add your first link above.</p></div>
      ) : (
        <div className="grid">
          <AnimatePresence mode="popLayout">
            {items.map((p, i) => {
              const pl = PLATFORM_MAP[p.platform] || { label: p.platform, color: '#7c3aed', glyph: '?' };
              return (
                <motion.article
                  layout
                  key={p.id}
                  className={`card glass ${p.active ? '' : 'paused'}`}
                  style={{ '--accent': pl.color }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 60 }}
                  transition={{ type: 'spring', stiffness: 140, damping: 18, delay: Math.min(i, 8) * 0.03 }}
                >
                  <div className="thumb">
                    {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
                    <span className="thumb-glyph" style={{ background: pl.color }}>{pl.glyph}</span>
                  </div>
                  <div className="card-body">
                    <div className="row between">
                      <span className="chip" style={{ color: pl.color, borderColor: `${pl.color}66` }}>{pl.label}</span>
                      <span className="muted small">{p.active ? `checked ${timeAgo(p.lastCheckedAt)}` : 'paused'}</span>
                    </div>
                    <h3 className="card-title">{p.title || prettyUrl(p.url)}</h3>
                    <div className="row between">
                      <div>
                        <span className={`price-new ${p.currentPrice ? '' : 'pending'}`}>{p.currentPrice ? inr(p.currentPrice) : 'Price pending'}</span>
                        {p.targetPrice && <span className="muted small"> · target {inr(p.targetPrice)}</span>}
                      </div>
                      <Sparkline history={p.history} color={pl.color} />
                    </div>
                    {p.lastError && <div className="error small">{p.lastError}</div>}
                    <div className="card-actions">
                      <a className="btn ghost sm" href={p.url} target="_blank" rel="noopener noreferrer">Open ↗</a>
                      <button className="btn ghost sm" onClick={() => checkNow(p)} disabled={checking === p.id}>
                        {checking === p.id ? 'Checking…' : 'Check now'}
                      </button>
                      <button className="btn ghost sm" onClick={() => toggle(p)}>{p.active ? 'Pause' : 'Resume'}</button>
                      <button className="btn ghost sm danger" onClick={() => remove(p)}>Delete</button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
