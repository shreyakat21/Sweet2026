import { motion } from 'framer-motion';
import { canShare, leaveRoom } from '../net/room';
import { Chip } from '../ui/Chip';
import { MacaronButton } from '../ui/MacaronButton';
import { MuteButton } from '../ui/MuteButton';
import { Title } from '../ui/Title';
import { useGame } from '../store/game';

export function Landing() {
  const goTo = useGame((s) => s.goTo);
  const startBaking = useGame((s) => s.startBaking);
  const phase = useGame((s) => s.room?.phase);
  const start = () => {
    if (phase && phase !== 'lobby') goTo('build');
    else if (canShare) goTo('lobby');
    else startBaking();
  };
  return (
    <motion.main
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-6 pt-[max(2rem,5vh)] pb-[max(1.75rem,4vh)] lg:items-start lg:justify-center lg:gap-10 lg:pl-[7vw] short:items-start short:justify-center short:gap-4 short:py-3 short:pl-[5vw]"
      exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.25 }}
    >
      <span className="pointer-events-auto absolute top-3 right-3 sm:top-5 sm:right-5"><MuteButton /></span>
      <div className="flex flex-col items-center gap-4 lg:items-start lg:gap-6 short:items-start short:gap-2">
        <Title />
        <motion.p
          className="glass rounded-full px-4 py-1.5 text-center text-[clamp(0.75rem,3.6vw,1rem)] font-bold whitespace-nowrap lg:px-5 lg:py-2 lg:text-lg"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}
        >
          Bake a cake of everything you did this year
        </motion.p>
      </div>
      <motion.div
        className="pointer-events-auto flex flex-col items-center gap-4 sm:flex-row sm:gap-5"
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.15, type: 'spring', damping: 14 }}
      >
        <MacaronButton onClick={start}>{phase ? 'Back to baking' : 'Start Game'}</MacaronButton>
        <MacaronButton tone="mint" onClick={() => goTo('gallery')}>Saved Cakes</MacaronButton>
        {phase && phase !== 'lobby' && <Chip onClick={leaveRoom}>Leave the shared kitchen</Chip>}
      </motion.div>
    </motion.main>
  );
}
