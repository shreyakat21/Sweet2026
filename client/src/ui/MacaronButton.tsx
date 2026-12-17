import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

const tones = {
  pink: { top: '#f8a3bd', edge: '#ef7fa2' },
  mint: { top: '#aee7cf', edge: '#85d2b3' },
  lavender: { top: '#d6c6f6', edge: '#b9a2ea' },
} as const;

interface Props {
  children: ReactNode;
  onClick?: () => void;
  submit?: boolean;
  disabled?: boolean;
  tone?: keyof typeof tones;
  size?: 'lg' | 'md' | 'sm';
}

/** Two macaron shells with cream between them. Pressing squashes the filling. */
export function MacaronButton({ children, onClick, submit, disabled, tone = 'pink', size = 'lg' }: Props) {
  const { top, edge } = tones[tone];
  const lg = size === 'lg';
  const box = { lg: 'h-[92px] w-64 text-2xl', md: 'h-[70px] w-44 text-lg', sm: 'h-[54px] min-w-24 shrink-0 px-4 text-base' }[size];
  const foot = {
    backgroundImage: `radial-gradient(circle at 5px 4px, ${edge} 5px, transparent 5.5px)`,
    backgroundSize: '10px 9px',
  };
  return (
    <motion.button
      data-squish="" type={submit ? 'submit' : 'button'} onClick={onClick} disabled={disabled}
      initial="rest" animate="rest" whileHover="hover" whileTap="press"
      className={`relative block font-display font-semibold text-cocoa transition-opacity select-none disabled:pointer-events-none disabled:opacity-45 ${box}`}
    >
      {/* Holds the button open to the width of its words. */}
      {size === 'sm' && <span className="invisible block whitespace-nowrap" aria-hidden>{children}</span>}
      <motion.span
        className="absolute inset-x-3 -bottom-2 h-5 rounded-full bg-cocoa/25 blur-md"
        variants={{ rest: { scaleX: 1 }, hover: { scaleX: 0.94 }, press: { scaleX: 1.04 } }}
      />
      <span className="absolute inset-x-0 bottom-0 h-[34%] rounded-[12px_12px_30px_30px]" style={{ background: edge }} />
      <span className="absolute inset-x-2 bottom-[27%] h-[18%] rounded-full bg-cream shadow-[inset_0_-3px_0_rgb(92_58_46/0.1)]" />
      <motion.span
        className="absolute inset-x-0 top-0 grid h-[60%] place-items-center rounded-[34px_34px_12px_12px] shadow-[inset_0_3px_0_rgb(255_255_255/0.55),inset_0_-6px_10px_rgb(92_58_46/0.08)]"
        style={{ background: top }}
        variants={{ rest: { y: 0, scaleY: 1 }, hover: { y: -3, scaleY: 1.03 }, press: { y: lg ? 11 : size === 'md' ? 8 : 6, scaleY: 0.94 } }}
        transition={{ type: 'spring', stiffness: 520, damping: 16 }}
      >
        <span className="absolute inset-x-2 -bottom-[5px] h-[9px]" style={foot} />
        <span className="relative whitespace-nowrap">{children}</span>
      </motion.span>
    </motion.button>
  );
}
