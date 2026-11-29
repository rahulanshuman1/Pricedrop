import { AnimatePresence, motion } from 'framer-motion';

const SKIN = '#fcd5b0';
const SHIRT = '#7c3aed';
const PANTS = '#1e293b';
const HAIR = '#1f2937';

// Joint angles in degrees (positive = clockwise = limb tip swings toward screen-left).
const POSES = {
  pull: { armL: -62, armR: -76, legL: [26, -26], legR: [-26, 26], head: -4, lean: -14, loop: 0.28, face: 'normal' },
  hop: { armL: 155, armR: -155, legL: 22, legR: -14, head: 0, lean: 0, face: 'happy' },
  idle: { armL: 5, armR: [-130, -98, -130], legL: 0, legR: 0, head: [-3, 3], lean: 0, loop: 1.1, face: 'normal' },
  wait: { armL: 28, armR: -28, legL: 0, legR: [0, -20], head: [-7, 7], lean: 0, loop: 0.55, face: 'wait' },
  happy: { armL: [150, 176], armR: [-150, -176], legL: [8, -8], legR: [-8, 8], head: [-5, 5], lean: 0, loop: 0.3, face: 'happy' },
  sad: { armL: 4, armR: -4, legL: 0, legR: 0, head: [-10, 10, -10, 10, 0], lean: 0, face: 'sad' },
};

const CONFETTI = ['#f43f5e', '#22d3ee', '#facc15', '#a78bfa', '#34d399', '#fb923c'];

function Face({ kind }) {
  const eye = { fill: '#111827' };
  const stroke = { fill: 'none', stroke: '#111827', strokeWidth: 2.4, strokeLinecap: 'round' };
  return (
    <g>
      {kind === 'happy' ? (
        <>
          <path d="M31 31 Q34 26 37 31" {...stroke} />
          <path d="M43 31 Q46 26 49 31" {...stroke} />
          <circle cx="29" cy="37" r="3" fill="#fb7185" opacity="0.55" />
          <circle cx="51" cy="37" r="3" fill="#fb7185" opacity="0.55" />
          <path d="M33 36 Q40 48 47 36 Z" fill="#7f1d1d" />
        </>
      ) : kind === 'sad' ? (
        <>
          <circle cx="34" cy="31" r="2.2" {...eye} />
          <circle cx="46" cy="31" r="2.2" {...eye} />
          <path d="M30 25 L37 27" {...stroke} strokeWidth="1.8" />
          <path d="M50 25 L43 27" {...stroke} strokeWidth="1.8" />
          <path d="M35 41 Q40 35 45 41" {...stroke} />
        </>
      ) : kind === 'wait' ? (
        <>
          <circle cx="34" cy="30" r="2.4" {...eye} />
          <circle cx="46" cy="30" r="2.4" {...eye} />
          <path d="M36 39 H44" {...stroke} />
        </>
      ) : (
        <>
          <circle cx="34" cy="30" r="2.3" {...eye} />
          <circle cx="46" cy="30" r="2.3" {...eye} />
          <path d="M35 37 Q40 42 45 37" {...stroke} />
        </>
      )}
    </g>
  );
}

function Bubble({ pose, mood }) {
  let content = null;
  if (pose === 'pull') content = 'Heave-ho!';
  else if (pose === 'hop') content = null;
  else if (mood === 'wait') {
    content = (
      <span className="dots">
        {[0, 1, 2].map((i) => (
          <motion.i key={i} animate={{ y: [0, -4, 0] }} transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.14 }} />
        ))}
      </span>
    );
  } else if (mood === 'happy') content = 'Yay! 🎉';
  else if (mood === 'sad') content = 'Oops!';

  return (
    <AnimatePresence mode="wait">
      {content && (
        <motion.div
          key={pose === 'pull' ? 'pull' : mood}
          className="bubble"
          initial={{ opacity: 0, scale: 0.4, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * phase: 'pull' (dragging the form in) -> 'hop' (jumps onto the card) -> 'stand'
 * mood (only used while standing): 'idle' | 'wait' | 'happy' | 'sad'
 */
export default function Boy({ phase, mood, cardHeight, pullX }) {
  const standX = 18;
  const h = cardHeight || 430;
  const pose = phase === 'stand' ? mood : phase;
  const p = POSES[pose];

  let animate;
  let transition;
  if (phase === 'pull') {
    animate = { x: pullX, y: [0, -4, 0] };
    transition = { x: { duration: 0.3 }, y: { duration: 0.28, repeat: Infinity } };
  } else if (phase === 'hop') {
    animate = { x: [pullX, (pullX + standX) / 2, standX], y: [0, -h - 48, -h + 4] };
    transition = { duration: 0.7, ease: 'easeInOut', times: [0, 0.5, 1] };
  } else if (mood === 'happy') {
    animate = { x: standX, y: [-h + 4, -h - 38, -h + 4] };
    transition = { x: { duration: 0.2 }, y: { duration: 0.7, repeat: Infinity, ease: 'easeOut' } };
  } else {
    animate = { x: standX, y: -h + 4 };
    transition = { duration: 0.25 };
  }

  const limb = p.loop
    ? { duration: p.loop, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
    : { duration: 0.4, ease: 'easeOut' };
  const joint = (originY) => ({ originX: 0.5, originY });

  return (
    <motion.div className="boy" initial={{ x: pullX, y: 0 }} animate={animate} transition={transition} aria-hidden="true">
      <Bubble pose={pose} mood={mood} />

      {mood === 'happy' && phase === 'stand' &&
        Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              className="confetti"
              style={{ background: CONFETTI[i % CONFETTI.length] }}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
              animate={{ x: Math.cos(a) * 86, y: Math.sin(a) * 70 - 30, opacity: [1, 1, 0], rotate: 360 }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut', delay: (i % 4) * 0.08 }}
            />
          );
        })}

      <svg viewBox="0 0 80 124" width="80" height="124" style={{ overflow: 'visible' }}>
        <ellipse cx="40" cy="123" rx="22" ry="4" fill="#000" opacity="0.22" />

        <motion.g animate={{ rotate: p.lean }} transition={{ duration: 0.3 }} style={joint(1)}>
          {/* legs */}
          <motion.g animate={{ rotate: p.legL }} transition={limb} style={joint(0)}>
            <rect x="29" y="78" width="10" height="26" rx="5" fill={PANTS} />
            <ellipse cx="32" cy="107" rx="8.5" ry="4.8" fill="#f8fafc" stroke="#cbd5e1" />
          </motion.g>
          <motion.g animate={{ rotate: p.legR }} transition={limb} style={joint(0)}>
            <rect x="41" y="78" width="10" height="26" rx="5" fill={PANTS} />
            <ellipse cx="44" cy="107" rx="8.5" ry="4.8" fill="#f8fafc" stroke="#cbd5e1" />
          </motion.g>

          {/* torso */}
          <rect x="24" y="46" width="32" height="38" rx="13" fill={SHIRT} />
          <rect x="24" y="62" width="32" height="5" fill="#a78bfa" opacity="0.55" />

          {/* arms */}
          <motion.g animate={{ rotate: p.armL }} transition={limb} style={joint(0)}>
            <rect x="19.5" y="49" width="9" height="28" rx="4.5" fill={SHIRT} />
            <circle cx="24" cy="80" r="5.2" fill={SKIN} />
          </motion.g>
          <motion.g animate={{ rotate: p.armR }} transition={limb} style={joint(0)}>
            <rect x="51.5" y="49" width="9" height="28" rx="4.5" fill={SHIRT} />
            <circle cx="56" cy="80" r="5.2" fill={SKIN} />
          </motion.g>

          {/* head */}
          <motion.g animate={{ rotate: p.head }} transition={limb} style={joint(1)}>
            <circle cx="23" cy="30" r="3.5" fill={SKIN} />
            <circle cx="57" cy="30" r="3.5" fill={SKIN} />
            <circle cx="40" cy="28" r="17" fill={SKIN} />
            <path d="M22.5 27 Q22 8 40 9 Q58 8 57.5 27 Q50 17 40 18.5 Q30 17 22.5 27 Z" fill={HAIR} />
            <path d="M34 11 Q40 3 46 11 Q40 9 34 11 Z" fill={HAIR} />
            <Face kind={p.face} />
            {pose === 'wait' && (
              <motion.path
                d="M60 14 Q63 20 60 22 Q57 20 60 14 Z"
                fill="#7dd3fc"
                animate={{ y: [0, 8], opacity: [1, 0] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
            )}
          </motion.g>
        </motion.g>
      </svg>
    </motion.div>
  );
}
