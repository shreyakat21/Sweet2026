import { canShare } from '../net/room';
import { useGame } from '../store/game';

/** Back to a shared cake, on to the lobby, or straight to baking where there are no rooms. */
export function startGame(): void {
  const { room, goTo, startBaking } = useGame.getState();
  if (room && room.phase !== 'lobby') goTo('build');
  else if (canShare) goTo('lobby');
  else startBaking();
}
