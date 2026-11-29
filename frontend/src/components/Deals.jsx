import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../api';
import { PLATFORM_MAP } from '../platforms';
import { inr, timeAgo } from '../format';
import PlatformTabs from './PlatformTabs';

const MIN_OPTIONS = [
  { v: 0, l: 'Any discount' },
  { v: 10, l: '10%+ off' },
  { v: 20, l: '20%+ off' },
  { v: 30, l: '30%+ off' },
  { v: 50, l: '50%+ off' },
];

export default function Deals({ toast }) {
  const [platform, setPlatform] = useState('all');
  const [minDiscount, setMinDiscount] = useState(0);
  const [items, setItems] = useState([]);
  const [noMrp, setNoMrp] = useState(0);
  const [counts, setCounts] = useState({ total: 0, platforms: {} });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = `minDiscount=${minDiscount}&platform=${platform}`;
      const [list, all] = await Promise.all([api.get(`/products/deals?${q}`), api.get('/products/deals?platform=all&minDiscount=0')]);
      setItems(list.items);
      setNoMrp(list.noMrp);
      const platforms = {};
      all.items.forEach((i) => {
        platforms[i.platform] = { total: (platforms[i.platform]?.total || 0) + 1 };
      });
      setCounts({ total: all.items.length, platforms });
    } catch (e) {
      toast(e.message);
    } finally {
      setLoading(false);
    }
  }, [platform, minDiscount, toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section>
      <div className="row between wrap">
        <div>
          <h2 className="h2">Below MRP</h2>
          <p className="muted small">Your tracked items that are selling for less than their MRP right now.</p>
        </div>
        <div className="row gap">
          <select className="input sel" value={minDiscount} onChange={(e) => setMinDiscount(Number(e.target.value))}>
            {MIN_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          <button className="btn ghost sm" onClick={load}>↻ Refresh</button>
        </div>
      </div>

      <PlatformTabs value={platform} onChange={setPlatform} summary={counts} />

      {loading && !items.length ? (
        <div className="grid"><div className="card glass skeleton" /><div className="card glass skeleton" /></div>
      ) : items.length === 0 ? (
        <motion.div className="empty glass" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="empty-art">🏷️</div>
          <h3>No discounted items{minDiscount ? ` at ${minDiscount}%+` : ''} yet</h3>
          <p className="muted">Items appear here when the store shows an MRP and the current price is lower. Add more links in the Watchlist.</p>
        </motion.div>
      ) : (
        <div className="grid">
          <AnimatePresence mode="popLayout">
            {items.map((p, i) => {
              const pl = PLATFORM_MAP[p.platform] || { label: p.platform, color: '#7c3aed', glyph: '?' };
              return (
                <motion.article
                  layout
                  key={p.id}
                  className="card glass"
                  style={{ '--accent': pl.color }}
                  initial={{ opacity: 0, y: 24, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 140, damping: 18, delay: Math.min(i, 8) * 0.04 }}
                  whileHover={{ y: -3 }}
                >
                  <div className="thumb">
                    {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
                    <span className="thumb-glyph" style={{ background: pl.color }}>{pl.glyph}</span>
                  </div>
                  <div className="card-body">
                    <div className="row between">
                      <span className="chip" style={{ color: pl.color, borderColor: `${pl.color}66` }}>{pl.label}</span>
                      <span className="muted small">checked {timeAgo(p.lastCheckedAt)}</span>
                    </div>
                    <h3 className="card-title">{p.title || 'Tracked item'}</h3>
                    <div className="price-row">
                      <span className="price-new">{inr(p.currentPrice)}</span>
                      <span className="price-old">{inr(p.mrp)}</span>
                      <span className="badge">{Math.round(p.discountPercent)}% off</span>
                    </div>
                    <div className="muted small">
                      You save {inr(p.saving)}
                      {p.atLowest ? ' · 🔥 lowest price we have seen' : ''}
                    </div>
                    <div className="card-actions">
                      <motion.a className="btn primary sm" href={p.url} target="_blank" rel="noopener noreferrer" whileTap={{ scale: 0.95 }}>
                        Open on {pl.label} ↗
                      </motion.a>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {noMrp > 0 && (
        <p className="muted small note">
          {noMrp} tracked item{noMrp > 1 ? 's' : ''} {noMrp > 1 ? "don't" : "doesn't"} show an MRP on the store page, so can&apos;t be compared here.
        </p>
      )}
    </section>
  );
}
