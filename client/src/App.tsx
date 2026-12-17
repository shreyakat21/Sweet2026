import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Scene } from './scene/Scene';
import { Build } from './screens/Build';
import { Gallery } from './screens/Gallery';
import { Landing } from './screens/Landing';
import { useGame } from './store/game';

export function App() {
  const screen = useGame((s) => s.screen);
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-full overflow-hidden">
        <Scene />
        <AnimatePresence mode="wait">
          {screen === 'landing' && <Landing key="landing" />}
          {screen === 'build' && <Build key="build" />}
          {screen === 'gallery' && <Gallery key="gallery" />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
