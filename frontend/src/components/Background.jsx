import { motion } from 'framer-motion';

const blobs = [
  { c: '#7c3aed', x: ['-10%', '20%', '-5%'], y: ['-10%', '15%', '-10%'], s: 520, d: 22 },
  { c: '#22d3ee', x: ['60%', '40%', '65%'], y: ['10%', '40%', '5%'], s: 460, d: 26 },
  { c: '#f43f5e', x: ['20%', '50%', '25%'], y: ['70%', '55%', '75%'], s: 420, d: 30 },
];

export default function Background() {
  return (
    <div className="bg" aria-hidden="true">
      {blobs.map((b, i) => (
        <motion.div
          key={i}
          className="blob"
          style={{ background: b.c, width: b.s, height: b.s }}
          animate={{ left: b.x, top: b.y, scale: [1, 1.15, 1] }}
          transition={{ duration: b.d, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      <div className="grain" />
    </div>
  );
}
