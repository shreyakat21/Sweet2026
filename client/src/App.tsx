import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Scene } from './scene/Scene';
import { Build } from './screens/Build';
import { Gallery } from './screens/Gallery';
import { Landing } from './screens/Landing';
import { Lobby } from './screens/Lobby';
import { useGame } from './store/game';
import { Notice } from './ui/BuddyBadge';
import { Social } from './ui/Social';
import { Trouble } from './ui/Trouble';

export function App() {
  const screen = useGame((s) => s.screen);
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-full overflow-hidden">
        <Trouble>
          <Scene />
          <div className="clear-of-notch">
            <AnimatePresence mode="wait">
              {screen === 'landing' && <Landing key="landing" />}
              {screen === 'lobby' && <Lobby key="lobby" />}
              {screen === 'build' && <Build key="build" />}
              {screen === 'gallery' && <Gallery key="gallery" />}
            </AnimatePresence>
            <Social />
            <Notice />
          </div>
        </Trouble>
      </div>
    </MotionConfig>
  );
}
