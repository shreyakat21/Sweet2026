import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { colors } from '@sweet/shared';
import { sound } from '../lib/sound';
import { useGame } from '../store/game';
import { MacaronButton } from '../ui/MacaronButton';
import { HUSH } from '../wish/mood';

const tints = [colors.strawberryDeep, '#e59a1c', colors.mintDeep, colors.lavenderDeep];

/** "Happy 2026!" bouncing in a letter at a time. */
export function Banner() {
  return (
    <h2 aria-label="Happy 2026!" className="font-display text-[clamp(2.9rem,min(13vw,15vh),7rem)] leading-none font-bold whitespace-nowrap">
      {[...'Happy 2026!'].map((letter, i) => (
        <motion.span
          key={i} aria-hidden className="inline-block whitespace-pre"
          style={{ color: tints[i % tints.length], WebkitTextStroke: `0.14em ${colors.cream}`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 0.05em 0 rgb(60 30 30 / 0.35))' }}
          initial={{ y: -160, opacity: 0, rotate: i % 2 ? 14 : -14 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 11, delay: HUSH + 0.5 + i * 0.06 }}
        >{letter}</motion.span>
      ))}
    </h2>
  );
}

export function PartyButtons() {
  const { relight, setDone } = useGame();
  useEffect(() => {
    sound.blow();
    const timer = setTimeout(() => sound.celebrate(), (HUSH + 0.4) * 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <motion.div className="pointer-events-auto flex items-end gap-4 pb-2" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: HUSH + 1.8 }}>
      <MacaronButton size="md" onClick={relight}>Wish again</MacaronButton>
      <MacaronButton size="sm" tone="lavender" onClick={() => setDone(false)}>Keep decorating</MacaronButton>
    </motion.div>
  );
}
