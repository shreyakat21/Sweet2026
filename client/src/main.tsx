import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { colors } from '@sweet/shared';
import { App } from './App';
import { openCakeLink } from './lib/cakeLinks';
import { readDraft } from './lib/draft';
import { startSoundtrack } from './lib/soundtrack';
import { canShare, invitedTo, returnToSeat } from './net/room';
import { useGame } from './store/game';
import './styles.css';

for (const [name, value] of Object.entries(colors)) {
  document.documentElement.style.setProperty(`--${name}`, value);
}

// Back to the same seat after a reload, into a friend's finished cake, into an invite, or back to the cake that was on the table.
if (!returnToSeat() && !openCakeLink()) {
  if (canShare && invitedTo()) useGame.getState().goTo('lobby');
  else if (readDraft()?.baking) useGame.getState().goTo('build');
}
startSoundtrack();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
