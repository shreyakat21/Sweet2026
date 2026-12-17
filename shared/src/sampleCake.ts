import type { Anchor, Cake, Flag, Topping, ToppingType } from './types';

let n = 0;
const top = (type: ToppingType, tier: number, u: number, v: number, rotation = 0): Topping =>
  make(type, { tier, face: 'top', u, v }, rotation);
const make = (type: ToppingType, anchor: Anchor, rotation: number): Topping => ({
  id: `sample-${n++}`, type, anchor, rotation, seed: 100 + n * 7, addedBy: 'bakery',
});

const ring = (count: number, offset: number, fn: (u: number, i: number) => Topping): Topping[] =>
  Array.from({ length: count }, (_, i) => fn((i + offset) / count, i));

/** The finished cake that spins on the landing page. */
export const sampleCake: Cake = {
  seed: 2026,
  plate: 'stand',
  shape: 'round',
  tiers: [
    { flavor: 'strawberry', frosting: 'rosettes', frostingColor: 'strawberry', drip: 'none' },
    { flavor: 'vanilla', frosting: 'smooth', frostingColor: 'buttercream', drip: 'chocolate' },
    { flavor: 'matcha', frosting: 'ruffles', frostingColor: 'mint', drip: 'none' },
  ],
  toppings: [
    top('strawberry', 2, 0.08, 0.52, 0.4),
    top('strawberry', 2, 0.42, 0.52, 1.9),
    top('strawberry', 2, 0.75, 0.52, 3.2),
    top('star', 2, 0.25, 0, 0.1),
    ...ring(5, 0.3, (u, i) => top(i % 2 ? 'macaron' : 'cherry', 1, u, 0.83, i * 1.3)),
    ...ring(5, 0.8, (u, i) => top(i % 2 ? 'flower' : 'strawberry', 1, u, 0.85, i * 2.1)),
    ...ring(7, 0.5, (u, i) => make(i % 2 ? 'flower' : 'star', { tier: 0, face: 'side', u, v: 0.5 }, i * 0.4)),
    ...ring(5, 0.2, (u, i) => make('sprinkles', { tier: 1, face: 'side', u, v: 0.22 }, i)),
  ],
};

const ledge = (id: string, text: string, color: Flag['color'], u: number): Flag => ({
  id, text, color, playerId: 'bakery', anchor: { tier: 0, face: 'top', u, v: 0.9 },
});

export const sampleFlags: Flag[] = [
  ledge('sample-flag-1', 'Ran my first 10K', 'pink', 0.12),
  ledge('sample-flag-2', 'Learned to bake bread', 'mint', 0.46),
  ledge('sample-flag-3', 'Made a new friend', 'pink', 0.8),
];
