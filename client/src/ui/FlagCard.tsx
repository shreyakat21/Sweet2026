import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { cleanFlagText, MAX_FLAG_TEXT, playerColors } from '@sweet/shared';
import { useGame } from '../store/game';
import { MacaronButton } from './MacaronButton';

const ideas = ['Ran my first 10K', 'Got the new job', 'Read 24 books', 'Learned to drive', 'Called Grandma every week'];

/** Where you write what you did. */
export function FlagCard({ id }: { id: string | null }) {
  const { flags, me, submitCard, closeCard } = useGame();
  const [text, setText] = useState(() => flags.find((f) => f.id === id)?.text ?? '');
  const [idea] = useState(() => ideas[Math.floor(Math.random() * ideas.length)]);
  const used = [...text].length;
  const ready = cleanFlagText(text).length > 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) submitCard(text);
  };
  return (
    <motion.div
      className="pointer-events-auto absolute inset-0 z-50 grid place-items-center bg-cocoa/25 p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) closeCard(); }}
    >
      <motion.form
        role="dialog" aria-modal="true" aria-labelledby="flag-question" onSubmit={submit}
        onKeyDown={(e) => { if (e.key === 'Escape') closeCard(); }}
        className="flex w-full max-w-md flex-col gap-4 rounded-[32px] bg-cream p-6 shadow-[0_24px_50px_-16px_rgb(92_58_46/0.5)]"
        initial={{ y: 40, rotate: -3, scale: 0.9 }} animate={{ y: 0, rotate: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      >
        <label id="flag-question" htmlFor="flag-text" className="text-center font-display text-2xl font-semibold">
          What did you accomplish in 2026?
        </label>
        <div className="relative pl-3">
          <span className="absolute top-0 left-0 h-[150%] w-2.5 rounded-full bg-[#e3b47c]" />
          <div className="relative rounded-r-2xl p-2" style={{ background: playerColors[me.color] }}>
            <input
              id="flag-text" autoFocus autoComplete="off" value={text} placeholder={idea} enterKeyHint="done"
              aria-describedby="flag-count"
              onChange={(e) => setText([...e.target.value].slice(0, MAX_FLAG_TEXT).join(''))}
              className="w-full rounded-r-xl border-2 border-dashed border-cream bg-transparent px-3 py-4 text-center font-flag text-2xl text-[#4a2a20] outline-none placeholder:text-[#4a2a20]/45"
            />
          </div>
        </div>
        <p id="flag-count" className={`text-right text-sm font-bold tabular-nums ${used >= MAX_FLAG_TEXT ? 'text-strawberry-deep' : 'text-cocoa-soft'}`}>
          {used} / {MAX_FLAG_TEXT}
        </p>
        <div className="flex justify-center gap-4">
          <MacaronButton size="sm" tone="lavender" onClick={closeCard}>Cancel</MacaronButton>
          <MacaronButton size="sm" submit disabled={!ready}>{id ? 'Save' : 'Place it'}</MacaronButton>
        </div>
      </motion.form>
    </motion.div>
  );
}
