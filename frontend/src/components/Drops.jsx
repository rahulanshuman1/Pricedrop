import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../api';
import PlatformTabs from './PlatformTabs';
import DropCard from './DropCard';

export default function Drops({ toast, onSummary }) {
  const [platform, setPlatform] = useState('all');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const platformRef = useRef(platform);
  platformRef.current = platform;

  const load = useCallback(
    async (p = 1, append = false, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [list, sum] = await Promise.all([
          api.get(`/drops?platform=${platformRef.current}&page=${p}&limit=20`),
          api.get('/drops/summary'),
        ]);
        setItems((prev) => (append ? [...prev, ...list.items] : list.items));
        setHasMore(list.hasMore);
        setPage(p);
        setSummary(sum);
        onSummary?.(sum);
      } catch (e) {
        if (!silent) toast(e.message);
      } finally {
        setLoading(false);
      }
    },
    [toast, onSummary]
  );

  useEffect(() => {
    load(1);
  }, [platform, load]);

  useEffect(() => {
    const id = setInterval(() => load(1, false, true), 60000);
    const onVis = () => document.visibilityState === 'visible' && load(1, false, true);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  const markSeen = async (d) => {
    if (d.seen) return;
    setItems((l) => l.map((x) => (x.id === d.id ? { ...x, seen: true } : x)));
    api.patch(`/drops/${d.id}/seen`).catch(() => {});
  };

  const remove = async (d) => {
    setItems((l) => l.filter((x) => x.id !== d.id));
    try {
      await api.del(`/drops/${d.id}`);
      load(1, false, true);
    } catch (e) {
      toast(e.message);
    }
  };

  const allSeen = async () => {
    await api.post('/drops/seen', { platform });
    load(1, false, true);
    toast('Marked as seen');
  };

  return (
    <section>
      <div className="row between wrap">
        <div>
          <h2 className="h2">Price drops</h2>
          <p className="muted small">Links to every item whose price fell, grouped by app.</p>
        </div>
        <div className="row gap">
          <button className="btn ghost sm" onClick={() => load(1)}>↻ Refresh</button>
          {summary?.unseen > 0 && <button className="btn ghost sm" onClick={allSeen}>Mark all seen</button>}
        </div>
      </div>

      <PlatformTabs value={platform} onChange={setPlatform} summary={summary} />

      {loading && !items.length ? (
        <div className="grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card glass skeleton" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <motion.div className="empty glass" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <motion.div className="empty-art" animate={{ y: [0, -10, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
            📉
          </motion.div>
          <h3>No drops yet{platform !== 'all' ? ' for this app' : ''}</h3>
          <p className="muted">Add product links in the Watchlist tab. When a price falls, it shows up here and we notify you.</p>
        </motion.div>
      ) : (
        <>
          <div className="grid">
            <AnimatePresence mode="popLayout">
              {items.map((d, i) => (
                <DropCard key={d.id} drop={d} index={i} onOpen={markSeen} onRemove={remove} />
              ))}
            </AnimatePresence>
          </div>
          {hasMore && (
            <div className="center">
              <button className="btn ghost" onClick={() => load(page + 1, true)}>Load more</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
