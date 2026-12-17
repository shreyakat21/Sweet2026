import { motion } from 'framer-motion';

const paths = {
  left: 'M9 5 4 10l5 5M4 10h9a6 6 0 0 1 0 12H9',
  right: 'M15 5l5 5-5 5M20 10h-9a6 6 0 0 0 0 12h4',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  home: 'M4 11 12 4l8 7M6 10v10h12V10M10 20v-5h4v5',
  undo: 'M9 5 4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3',
  hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v9a6 6 0 0 1-6 6c-3 0-4-1.5-5.5-4L4 14a1.5 1.5 0 0 1 2.5-1.5L8 14',
} as const;

interface Props {
  label: string;
  icon: keyof typeof paths;
  onClick: () => void;
  disabled?: boolean;
  big?: boolean;
}

export function RoundButton({ label, icon, onClick, disabled, big }: Props) {
  return (
    <motion.button
      type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      whileHover={{ scale: 1.08 }} whileTap={{ scaleX: 1.08, scaleY: 0.82 }} transition={{ type: 'spring', stiffness: 520, damping: 14 }}
      className={`grid place-items-center rounded-full bg-white/90 text-cocoa shadow-[0_3px_0_rgb(92_58_46/0.14)] disabled:opacity-40 ${big ? 'size-12' : 'size-10'}`}
    >
      <svg viewBox="0 0 24 24" className={big ? 'size-6' : 'size-5'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={paths[icon]} />
      </svg>
    </motion.button>
  );
}
