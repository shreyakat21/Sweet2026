import { motion } from 'framer-motion';

const paths = {
  left: 'M9 5 4 10l5 5M4 10h9a6 6 0 0 1 0 12H9',
  back: 'M14.5 5l-7 7 7 7',
  right: 'M15 5l5 5-5 5M20 10h-9a6 6 0 0 0 0 12h4',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  home: 'M4 11 12 4l8 7M6 10v10h12V10M10 20v-5h4v5',
  undo: 'M9 5 4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3',
  sound: 'M4 10v4h3l5 4V6L7 10zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10',
  muted: 'M4 10v4h3l5 4V6L7 10zM16 10l5 5M21 10l-5 5',
  chat: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 11h.01M12 11h.01M16 11h.01',
  heart: 'M12 20C6 16 3.5 12.8 3.5 9.2 3.5 6.5 5.5 4.5 8 4.5c1.8 0 3.2 1 4 2.5.8-1.5 2.2-2.5 4-2.5 2.5 0 4.5 2 4.5 4.7C20.5 12.8 18 16 12 20z',
  close: 'M6 6l12 12M18 6 6 18',
  send: 'M5 12h13M12.5 6l6 6-6 6',
  pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
} as const;

interface Props {
  label: string;
  icon: keyof typeof paths;
  onClick?: () => void;
  /** Sends the form it's in. */
  submit?: boolean;
  disabled?: boolean;
  big?: boolean;
}

export function RoundButton({ label, icon, onClick, submit, disabled, big }: Props) {
  return (
    <motion.button
      type={submit ? 'submit' : 'button'} aria-label={label} title={label} onClick={onClick} disabled={disabled}
      whileHover={{ scale: 1.08 }} whileTap={{ scaleX: 1.08, scaleY: 0.82 }} transition={{ type: 'spring', stiffness: 520, damping: 14 }}
      className={`grid place-items-center rounded-full bg-white/90 text-cocoa shadow-[0_3px_0_rgb(92_58_46/0.14)] disabled:opacity-40 ${big ? 'size-12' : 'size-10'}`}
    >
      <svg viewBox="0 0 24 24" className={big ? 'size-6' : 'size-5'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={paths[icon]} />
      </svg>
    </motion.button>
  );
}
