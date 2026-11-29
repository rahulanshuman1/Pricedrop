import { motion } from 'framer-motion';
import { PLATFORMS } from '../platforms';

export default function PlatformTabs({ value, onChange, summary }) {
  const tabs = [{ key: 'all', short: 'All', color: '#7c3aed', glyph: '★' }, ...PLATFORMS];
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const stat = t.key === 'all' ? summary : summary?.platforms?.[t.key];
        const total = stat?.total || 0;
        const unseen = stat?.unseen || 0;
        const active = value === t.key;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={active}
            className={`tab ${active ? 'active' : ''}`}
            onClick={() => onChange(t.key)}
          >
            {active && <motion.span layoutId="tab-pill" className="tab-pill" style={{ background: `${t.color}33`, borderColor: `${t.color}99` }} />}
            <span className="tab-dot" style={{ background: t.color }}>{t.glyph}</span>
            <span className="tab-label">{t.short}</span>
            {total > 0 && <span className="tab-count">{total}</span>}
            {unseen > 0 && <span className="tab-unseen" />}
          </button>
        );
      })}
    </div>
  );
}
