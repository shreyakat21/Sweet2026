import { cleanName, type Baker, type SavedCake } from '@sweet/shared';
import { useGame } from '../store/game';
import { takePhoto } from './photo';

/** The cake on the table right now, ready to save or photograph. */
export function finishedCake(): Omit<SavedCake, 'thumbnail'> {
  const { cake, flags, candle, players, bakeId } = useGame.getState();
  const bakers = players.map(({ id, name, color }): Baker => ({ id, name: cleanName(name), color }));
  return { version: 1, id: bakeId, savedAt: Date.now(), bakers, cake, flags, candle };
}

export const thumbnail = (cake: Omit<SavedCake, 'thumbnail'>): string => takePhoto(cake, 480, 480).toDataURL('image/jpeg', 0.86);
