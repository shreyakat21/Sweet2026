import { useSyncExternalStore } from 'react';

export interface Quality {
  dpr: [number, number];
  ambientOcclusion: boolean;
  bloom: boolean;
  /** Blur behind the frosted panels. Costly over a moving scene, so phones get a plain, creamier panel. */
  frost: boolean;
  shadowSize: number;
  sparkles: number;
  samples: number;
  /** Sparks per firework. */
  fireworks: number;
}

const high: Quality = { dpr: [1, 2], ambientOcclusion: true, bloom: true, frost: true, shadowSize: 2048, sparkles: 70, samples: 4, fireworks: 170 };
const medium: Quality = { ...high, dpr: [1, 1.25], ambientOcclusion: false, sparkles: 50, fireworks: 140 };
const phone: Quality = { ...medium, dpr: [1, 1.5], frost: false, shadowSize: 1024, sparkles: 28, fireworks: 90 };
const light: Quality = { ...phone, dpr: [1, 1], samples: 2, sparkles: 16, fireworks: 70 };
const lightest: Quality = { ...light, bloom: false, samples: 0, sparkles: 0, fireworks: 50 };

/** Best first. Each device starts at the top of its list. */
const onPhones = [phone, light, lightest];
const onComputers = [high, medium, light, lightest];

const query = window.matchMedia('(pointer: coarse), (max-width: 720px)');
let drops = 0;
const listeners = new Set<() => void>();

// Hidden tabs barely draw, and the first frames back are slow. Neither says anything about the device.
let seenSince = performance.now();
document.addEventListener('visibilitychange', () => { seenSince = performance.now(); });

/** Called each time the frame rate stays poor: steps down one quality level. */
export function reduceQuality() {
  if (document.hidden || performance.now() - seenSince < 4000 || drops >= onComputers.length) return;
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
  const levels = query.matches ? onPhones : onComputers;
  return levels[Math.min(drops, levels.length - 1)]!;
}

export const useQuality = (): Quality => useSyncExternalStore(subscribe, current);
