import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

/** Small pill button. Give it `on` when it switches something. */
export function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button" aria-pressed={on} onClick={onClick} whileTap={{ scaleY: 0.86, scaleX: 1.05 }}
      className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors ${on ? 'bg-strawberry text-cocoa' : 'bg-white/70 text-cocoa hover:bg-white'}`}
    >
      {children}
    </motion.button>
  );
}
