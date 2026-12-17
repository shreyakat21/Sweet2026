import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { allDone, STEPS, useGame } from '../store/game';
import { FlagCard } from '../ui/FlagCard';
import { MacaronButton } from '../ui/MacaronButton';
import { RoundButton } from '../ui/RoundButton';
import { StepBar } from '../ui/StepBar';
import { stepPanels } from './BuildSteps';
import { FlagsPanel } from './FlagsPanel';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const s = useGame.getState();
      const topping = s.cake.toppings.find((t) => t.id === s.selected);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        s.undo();
      } else if (e.key === 'Escape') {
        s.setTool(null);
        s.putDown();
        s.lookAt(null);
      } else if (topping && (e.key === 'Delete' || e.key === 'Backspace')) {
        s.select(null);
        s.dispatch({ type: 'topping:remove', id: topping.id });
      } else if (s.step === 'flags' && s.selected && (e.key === 'Delete' || e.key === 'Backspace')) {
        s.flagAction({ type: 'flag:remove', id: s.selected });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function StepPanel() {
  const { step, setStep, goTo } = useGame();
  if (step === 'flags') return <FlagsPanel />;
  const at = STEPS.indexOf(step);
  const { title, Panel } = stepPanels[step];
  return (
    <section className="glass pointer-events-auto w-full max-w-3xl rounded-[30px] p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <MacaronButton size="sm" tone="lavender" onClick={() => (at ? setStep(STEPS[at - 1]!) : goTo('landing'))}>Back</MacaronButton>
        <h2 className="text-center font-display text-lg leading-tight font-semibold sm:text-2xl">{title}</h2>
        <MacaronButton size="sm" onClick={() => setStep(STEPS[at + 1]!)}>{step === 'toppings' ? 'Flags' : 'Next'}</MacaronButton>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
          <Panel />
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/** Shown once everyone agrees the cake is finished. The candle follows in milestone 4. */
function Finished() {
  const count = useGame((s) => s.flags.length);
  const setDone = useGame((s) => s.setDone);
  return (
    <motion.section className="glass pointer-events-auto flex flex-col items-center gap-3 rounded-[30px] px-8 py-5" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <h2 className="font-display text-2xl font-semibold">{count === 1 ? 'One thing to celebrate' : count ? `${count} things to celebrate` : 'What a cake'}</h2>
      <MacaronButton size="md" tone="lavender" onClick={() => setDone(false)}>Keep decorating</MacaronButton>
    </motion.section>
  );
}

export function Build() {
  const { goTo, undo, card } = useGame();
  const finished = useGame(allDone);
  const canUndo = useGame((s) => s.history.some((h) => h.playerId === s.me.id));
  useShortcuts();
  return (
    <motion.main
      className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-between gap-3 p-3 sm:p-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <header className="flex w-full items-center justify-between gap-2">
        <span className="pointer-events-auto"><RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} /></span>
        {!finished && <StepBar />}
        <span className="pointer-events-auto"><RoundButton big label="Undo my last change" icon="undo" onClick={undo} disabled={!canUndo} /></span>
      </header>
      {finished ? <Finished /> : <StepPanel />}
      <AnimatePresence>{card && <FlagCard key={card.id ?? 'new'} id={card.id} />}</AnimatePresence>
    </motion.main>
  );
}
