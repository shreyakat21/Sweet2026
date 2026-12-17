import { useEffect } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Scene } from './scene/Scene';
import { Build } from './screens/Build';
import { Gallery } from './screens/Gallery';
import { Landing } from './screens/Landing';
import { Lobby } from './screens/Lobby';
import { invitedTo, returnToSeat } from './net/room';
import { useGame } from './store/game';
import { Notice } from './ui/BuddyBadge';

export function App() {
  const screen = useGame((s) => s.screen);
  useEffect(() => {
    returnToSeat();
    if (invitedTo()) useGame.getState().goTo('lobby');
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-full overflow-hidden">
        <Scene />
        <AnimatePresence mode="wait">
          {screen === 'landing' && <Landing key="landing" />}
          {screen === 'lobby' && <Lobby key="lobby" />}
          {screen === 'build' && <Build key="build" />}
          {screen === 'gallery' && <Gallery key="gallery" />}
        </AnimatePresence>
        <Notice />
      </div>
    </MotionConfig>
  );
}
