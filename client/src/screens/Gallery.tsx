import { motion } from 'framer-motion';
import { MacaronButton } from '../ui/MacaronButton';
import { useGame } from '../store/game';

export function Gallery() {
  const goTo = useGame((s) => s.goTo);
  return (
    <motion.main className="absolute inset-0 grid place-items-center p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section
        className="glass flex max-w-md flex-col items-center gap-4 rounded-[36px] px-8 py-9 text-center"
        initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      >
        {/* An empty cake dome. */}
        <svg viewBox="0 0 140 100" className="w-36" aria-hidden>
          <path d="M25 78V58a45 45 0 0 1 90 0v20z" fill="#fff" opacity="0.7" stroke="#b9a2ea" strokeWidth="4" />
          <circle cx="70" cy="9" r="6" fill="#f78fb0" />
          <path d="M40 58a30 30 0 0 1 14-25" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <rect x="12" y="77" width="116" height="11" rx="5.5" fill="#85d2b3" />
        </svg>
        <h2 className="font-display text-3xl font-semibold">No cakes saved yet</h2>
        <p className="text-lg text-cocoa-soft">Cakes you save on this device will show up here.</p>
        <MacaronButton size="md" onClick={() => goTo('landing')}>Back</MacaronButton>
      </motion.section>
    </motion.main>
  );
}
