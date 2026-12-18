import { motion } from 'framer-motion';
import { playerColors } from '@sweet/shared';
import { STEPS, useGame, type Step } from '../store/game';

const names: Record<Step, string> = {
  plate: 'Stand', shape: 'Shape', tiers: 'Tiers', frosting: 'Frosting', drip: 'Drip', toppings: 'Toppings', flags: 'Flags',
};

/** Progress through the recipe. Any step already visited can be reopened. */
export function StepBar() {
  const { step, reached, setStep, room, me } = useGame();
  const buddy = room?.players.find((p) => p.id !== me.id && p.connected);
  const at = STEPS.indexOf(step);
  return (
    <nav aria-label="Baking steps" className="glass pointer-events-auto rounded-full p-1.5 sm:px-3 sm:py-2">
      <ol className="flex items-center">
        {STEPS.map((s, i) => {
          const open = i <= reached;
          return (
            <li key={s} className="relative flex items-center">
              {buddy?.step === i && (
                <motion.span
                  layoutId="buddy-step" title={`${buddy.name} is here`} className="absolute -right-0.5 -bottom-1 z-10 size-3.5 rounded-full border-2 border-white"
                  style={{ background: playerColors[buddy.color] }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                />
              )}
              {i > 0 && (
                <span className="h-1.5 w-1 overflow-hidden rounded-full bg-cocoa/10 sm:w-5">
                  <motion.span className="block h-full origin-left bg-strawberry" initial={false} animate={{ scaleX: i <= at ? 1 : 0 }} />
                </span>
              )}
              <motion.button
                type="button" disabled={!open} onClick={() => setStep(s)} aria-label={names[s]} aria-current={s === step ? 'step' : undefined}
                whileTap={{ scaleY: 0.85 }}
                className={`flex h-8 items-center gap-1.5 rounded-full px-[5px] font-display sm:px-2.5 text-sm font-semibold transition-colors ${
                  s === step ? 'bg-strawberry text-cocoa' : i < at ? 'bg-blush' : open ? 'bg-white/80' : 'bg-white/50 text-cocoa/45'}`}
              >
                <span>{i + 1}</span>
                <span className={s === step ? '' : 'hidden lg:inline'}>{names[s]}</span>
              </motion.button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
