import { motion } from 'framer-motion';
import { PLATES, type Plate } from '@sweet/shared';
import { useGame } from '../store/game';
import { MacaronButton } from '../ui/MacaronButton';
import { PlateIcon } from '../ui/PlateIcon';

const names: Record<Plate, string> = { plate: 'Round plate', stand: 'Cake stand', board: 'Wooden board', doily: 'Doily' };

/** Step one of the builder. The remaining steps arrive in milestone 2. */
export function Build() {
  const { plate, setPlate, goTo } = useGame();
  return (
    <motion.main className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-5 pb-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="pointer-events-auto self-start"><MacaronButton size="md" tone="lavender" onClick={() => goTo('landing')}>Back</MacaronButton></div>
      <motion.section
        className="glass pointer-events-auto w-full max-w-2xl rounded-[32px] p-5"
        initial={{ y: 80 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}
      >
        <h2 className="mb-3 text-center font-display text-2xl font-semibold">What's your cake sitting on?</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Cake stand">
          {PLATES.map((p) => (
            <motion.button
              key={p} type="button" role="radio" aria-checked={plate === p} onClick={() => setPlate(p)}
              whileHover={{ y: -3 }} whileTap={{ scale: 0.92, scaleY: 0.86 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}
              className={`flex flex-col items-center gap-1 rounded-3xl border-[3px] px-2 py-3 font-bold transition-colors ${plate === p ? 'border-strawberry bg-blush' : 'border-transparent bg-white/70'}`}
            >
              <PlateIcon type={p} />
              {names[p]}
            </motion.button>
          ))}
        </div>
      </motion.section>
    </motion.main>
  );
}
