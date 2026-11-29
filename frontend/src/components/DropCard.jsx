import { useEffect, useState } from 'react';
import { motion, animate } from 'framer-motion';
import { PLATFORM_MAP } from '../platforms';
import { inr, timeAgo } from '../format';

function CountUp({ value }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration: 0.9, ease: 'easeOut', onUpdate: (x) => setV(x) });
    return () => controls.stop();
  }, [value]);
  return <>{inr(Math.round(v))}</>;
}

export default function DropCard({ drop, index, onOpen, onRemove }) {
  const p = PLATFORM_MAP[drop.platform] || { label: drop.platform, color: '#7c3aed', glyph: '?' };
  const saved = drop.oldPrice - drop.newPrice;

  return (
    <motion.article
      layout
      className={`card glass ${drop.seen ? '' : 'fresh'}`}
      style={{ '--accent': p.color }}
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -60, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 140, damping: 18, delay: Math.min(index, 8) * 0.04 }}
      whileHover={{ y: -3 }}
    >
      <div className="thumb">
        {drop.image ? <img src={drop.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
        <span className="thumb-glyph" style={{ background: p.color }}>{p.glyph}</span>
      </div>

      <div className="card-body">
        <div className="row between">
          <span className="chip" style={{ color: p.color, borderColor: `${p.color}66` }}>{p.label}</span>
          <span className="muted small">{timeAgo(drop.createdAt)}</span>
        </div>
        <h3 className="card-title">{drop.title || 'Tracked item'}</h3>

        <div className="price-row">
          <span className="price-new"><CountUp value={drop.newPrice} /></span>
          <span className="price-old">{inr(drop.oldPrice)}</span>
          <motion.span
            className="badge"
            animate={drop.seen ? {} : { scale: [1, 1.08, 1] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            ▼ {Math.round(drop.percent)}%
          </motion.span>
        </div>
        <div className="muted small">
          You save {inr(saved)}
          {drop.mrp ? ` · MRP ${inr(drop.mrp)}` : ''}
          {drop.reason === 'target' ? ' · target hit 🎯' : ''}
        </div>

        <div className="row gap">
          <motion.a
            className="btn primary sm"
            href={drop.url}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.95 }}
            onClick={() => onOpen(drop)}
          >
            Open on {p.label} ↗
          </motion.a>
          <button className="btn ghost sm" onClick={() => onRemove(drop)} aria-label="Dismiss">✕</button>
        </div>
      </div>
    </motion.article>
  );
}
