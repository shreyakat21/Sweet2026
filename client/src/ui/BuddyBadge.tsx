import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { STEPS, type Step } from '@sweet/shared';
import { useLink } from '../net/room';
import { useGame } from '../store/game';
import { BakerFace } from './BakerFace';

const doing: Record<Step, string> = {
  plate: 'picking a stand', shape: 'choosing a shape', tiers: 'stacking tiers', frosting: 'frosting',
  drip: 'adding drips', toppings: 'adding toppings', flags: 'planting flags',
};

/** Who you're baking with and what they're up to. */
export function BuddyBadge() {
  const { room, me } = useGame();
  const status = useLink((s) => s.status);
  const buddy = room?.players.find((p) => p.id !== me.id);
  if (!room || !buddy) return null;
  const lost = status === 'lost';
  const text = lost ? 'Reconnecting you…'
    : !buddy.connected ? `${buddy.name} stepped away`
    : room.phase !== 'build' ? buddy.name
    : room.done.includes(buddy.id) ? `${buddy.name} is all done!`
    : `${buddy.name} is ${doing[STEPS[buddy.step]!]}`;
  return (
    <motion.p
      role="status" layout initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
      className="glass flex items-center gap-2 rounded-full py-1 pr-4 pl-2 text-sm font-bold"
    >
      <span className={lost || !buddy.connected ? 'opacity-40 grayscale' : ''}><BakerFace small color={buddy.color} happy={room.done.includes(buddy.id)} /></span>
      {text}
    </motion.p>
  );
}

/** Connection news that isn't tied to one screen. Goes away by itself. */
export function Notice() {
  const notice = useLink((s) => s.notice);
  const elsewhere = useGame((s) => s.screen !== 'lobby' || s.room !== null);
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    setSeen(null);
    if (!notice) return;
    const timer = setTimeout(() => setSeen(notice), 7000);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <AnimatePresence>
      {notice && elsewhere && seen !== notice && (
        <motion.p
          role="alert" className="glass pointer-events-none absolute inset-x-0 top-20 z-50 mx-auto w-fit max-w-[90vw] rounded-full px-5 py-2.5 text-center font-bold"
          initial={{ y: -50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -50, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}
        >{notice}</motion.p>
      )}
    </AnimatePresence>
  );
}
