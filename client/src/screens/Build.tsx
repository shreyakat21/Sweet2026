import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { STEPS, useGame } from '../store/game';
import { MacaronButton } from '../ui/MacaronButton';
import { RoundButton } from '../ui/RoundButton';
import { StepBar } from '../ui/StepBar';
import { stepPanels } from './BuildSteps';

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
      } else if (topping && (e.key === 'Delete' || e.key === 'Backspace')) {
        s.select(null);
        s.dispatch({ type: 'topping:remove', id: topping.id });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function Build() {
  const { step, setStep, goTo, undo } = useGame();
  const canUndo = useGame((s) => s.history.some((h) => h.playerId === s.me.id));
  const at = STEPS.indexOf(step);
  const { title, Panel } = stepPanels[step];
  const next = STEPS[at + 1];
  useShortcuts();
  return (
    <motion.main
      className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-between p-3 sm:p-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <header className="flex w-full items-center justify-between gap-2">
        <span className="pointer-events-auto"><RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} /></span>
        <StepBar />
        <span className="pointer-events-auto"><RoundButton big label="Undo my last change" icon="undo" onClick={undo} disabled={!canUndo} /></span>
      </header>
      <section className="glass pointer-events-auto w-full max-w-3xl rounded-[30px] p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <MacaronButton size="sm" tone="lavender" onClick={() => (at ? setStep(STEPS[at - 1]!) : goTo('landing'))}>Back</MacaronButton>
          <h2 className="text-center font-display text-lg leading-tight font-semibold sm:text-2xl">{title}</h2>
          {next ? <MacaronButton size="sm" onClick={() => setStep(next)}>Next</MacaronButton> : <span className="w-24 shrink-0" />}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
            <Panel />
          </motion.div>
        </AnimatePresence>
      </section>
    </motion.main>
  );
}
