import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { STEPS, useCanUndo, useGame } from '../store/game';
import { BuddyBadge } from '../ui/BuddyBadge';
import { FlagCard } from '../ui/FlagCard';
import { MacaronButton } from '../ui/MacaronButton';
import { MuteButton } from '../ui/MuteButton';
import { RoundButton } from '../ui/RoundButton';
import { StepBar } from '../ui/StepBar';
import { stepPanels } from './BuildSteps';
import { FlagsPanel } from './FlagsPanel';
import { Banner, PartyPanel } from './Party';
import { Wish } from './Wish';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const s = useGame.getState();
      if (s.phase !== 'build') return;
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
    <section className="docked glass pointer-events-auto w-full max-w-3xl short:rounded-[24px] short:p-2.5 rounded-[30px] p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <MacaronButton size="sm" tone="lavender" onClick={() => (at ? setStep(STEPS[at - 1]!) : goTo('landing'))}>Back</MacaronButton>
        <h2 className="text-center font-display text-lg leading-tight font-semibold sm:text-2xl short:text-base">{title}</h2>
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

export function Build() {
  const { goTo, undo, card, phase } = useGame();
  const building = phase === 'build';
  const canUndo = useCanUndo();
  useShortcuts();
  return (
    <motion.main
      className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-between gap-3 p-3 sm:p-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <header className="flex w-full items-center justify-between gap-2">
        <span className={`pointer-events-auto ${building ? 'lg:w-[6.5rem] short:w-[6.5rem]' : ''}`}><RoundButton big label="Home" icon="home" onClick={() => goTo('landing')} /></span>
        {building && <StepBar />}
        {/* No room beside the steps on small screens, so the sound button tucks in underneath. */}
        <span className="pointer-events-auto relative flex gap-2">
          <span className={building ? 'absolute top-[3.6rem] right-0 lg:static short:static' : ''}><MuteButton /></span>
          {building && <RoundButton big label="Undo my last change" icon="undo" onClick={undo} disabled={!canUndo} />}
        </span>
      </header>
      <div className="absolute top-[4.75rem] left-3 sm:top-[5.5rem] sm:left-5 short:top-[4.2rem]"><BuddyBadge /></div>
      {building && <StepPanel />}
      {phase === 'wish' && <Wish />}
      {phase === 'celebrate' && <><div className="absolute top-[9vh]"><Banner /></div><PartyPanel /></>}
      <AnimatePresence>{card && <FlagCard key={card.id ?? 'new'} id={card.id} />}</AnimatePresence>
    </motion.main>
  );
}
