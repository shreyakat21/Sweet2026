import { useSyncExternalStore } from 'react';

export interface Quality {
  dpr: [number, number];
  ambientOcclusion: boolean;
  shadowSize: number;
  sparkles: number;
  samples: number;
  /** Sparks per firework. */
  fireworks: number;
}

const high: Quality = { dpr: [1, 2], ambientOcclusion: true, shadowSize: 2048, sparkles: 70, samples: 4, fireworks: 170 };
const medium: Quality = { dpr: [1, 1.25], ambientOcclusion: false, shadowSize: 2048, sparkles: 50, samples: 4, fireworks: 140 };
const low: Quality = { dpr: [1, 1.5], ambientOcclusion: false, shadowSize: 1024, sparkles: 28, samples: 4, fireworks: 90 };
const lowest: Quality = { ...low, dpr: [1, 1] };

const query = window.matchMedia('(pointer: coarse), (max-width: 720px)');
let drops = 0;
const listeners = new Set<() => void>();

/** Called each time the frame rate stays poor: steps down one quality level. */
export function reduceQuality() {
  if (drops >= 2) return;
  drops++;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  query.addEventListener('change', l);
  return () => {
    listeners.delete(l);
    query.removeEventListener('change', l);
  };
}

function current(): Quality {
  if (drops >= 2) return lowest;
  if (query.matches) return drops ? lowest : low;
  return drops ? medium : high;
}

export const useQuality = (): Quality => useSyncExternalStore(subscribe, current);
