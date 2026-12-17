import { create } from 'zustand';
import { sampleCake, type Plate } from '@sweet/shared';

export type Screen = 'landing' | 'build' | 'gallery';

interface GameState {
  screen: Screen;
  plate: Plate;
  goTo: (screen: Screen) => void;
  setPlate: (plate: Plate) => void;
}

export const useGame = create<GameState>((set) => ({
  screen: 'landing',
  plate: sampleCake.plate,
  goTo: (screen) => set({ screen }),
  setPlate: (plate) => set({ plate }),
}));
