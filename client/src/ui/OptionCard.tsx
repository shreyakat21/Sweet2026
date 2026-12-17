import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

interface Props {
  label: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}

/** A pickable tile with a picture and a label. */
export function OptionCard({ label, selected, onSelect, children }: Props) {
  return (
    <motion.button
      type="button" role="radio" aria-checked={selected} onClick={onSelect}
      whileHover={{ y: -3 }} whileTap={{ scaleX: 1.03, scaleY: 0.88 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}
      className={`flex min-w-0 flex-col items-center justify-end gap-1 rounded-2xl border-[3px] px-1.5 py-2 text-sm leading-tight font-bold transition-colors ${selected ? 'border-strawberry bg-blush' : 'border-transparent bg-white/70'}`}
    >
      {/* A happy hop when it gets picked. */}
      <motion.span
        className="grid place-items-center" initial={false}
        animate={selected ? { scale: [1, 1.18, 0.96, 1], rotate: [0, -7, 5, 0] } : { scale: 1, rotate: 0 }} transition={{ duration: 0.45 }}
      >{children}</motion.span>
      {label}
    </motion.button>
  );
}

export function Options({ label, columns, children }: { label: string; columns: string; children: ReactNode }) {
  return <div role="radiogroup" aria-label={label} className={`grid gap-2 ${columns}`}>{children}</div>;
}
