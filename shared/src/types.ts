import type { FrostingColor, PlayerColor } from './tokens';

// Shared cake links store places in these lists, so only add to the end. See cakeLink.ts.
export const PLATES = ['plate', 'stand', 'board', 'doily'] as const;
export const SHAPES = ['round', 'square', 'heart'] as const;
export const FLAVORS = ['vanilla', 'chocolate', 'strawberry', 'matcha', 'redVelvet', 'funfetti'] as const;
export const FROSTINGS = ['smooth', 'rosettes', 'ruffles', 'naked'] as const;
export const DRIPS = ['none', 'chocolate', 'caramel', 'strawberry'] as const;
export const TOPPINGS = [
  'strawberry', 'cherry', 'macaron', 'donut', 'chocolate', 'flower', 'star', 'sprinkles', 'numbers',
] as const;
export const CANDLES = ['numbers', 'striped'] as const;
export const PHASES = ['lobby', 'build', 'wish', 'celebrate'] as const;
/** The recipe, in order. */
export const STEPS = ['plate', 'shape', 'tiers', 'frosting', 'drip', 'toppings', 'flags'] as const;

export type Plate = (typeof PLATES)[number];
export type Shape = (typeof SHAPES)[number];
export type Flavor = (typeof FLAVORS)[number];
export type FrostingStyle = (typeof FROSTINGS)[number];
export type DripType = (typeof DRIPS)[number];
export type ToppingType = (typeof TOPPINGS)[number];
export type CandleStyle = (typeof CANDLES)[number];
export type Step = (typeof STEPS)[number];
export type Phase = (typeof PHASES)[number];

export interface Player {
  id: string;
  name: string;
  color: PlayerColor;
  ready: boolean;
  connected: boolean;
}

export interface Tier {
  flavor: Flavor;
  frosting: FrostingStyle;
  frostingColor: FrostingColor;
  drip: DripType;
}

/**
 * Where something sits on the cake, independent of the cake's shape, so items
 * stay attached when the shape or tier count changes.
 * - `u`: fraction (0..1) of the way around the tier's outline
 * - `v`: on 'top', 0 = center and 1 = edge; on 'side', 0 = bottom and 1 = top
 */
export interface Anchor {
  tier: number;
  face: 'top' | 'side';
  u: number;
  v: number;
}

export interface Topping {
  id: string;
  type: ToppingType;
  anchor: Anchor;
  /** Spin around the surface normal, in radians. */
  rotation: number;
  seed: number;
  addedBy: string;
}

export interface Flag {
  id: string;
  text: string;
  playerId: string;
  color: PlayerColor;
  anchor: Anchor;
}

export interface Cake {
  seed: number;
  plate: Plate;
  shape: Shape;
  tiers: Tier[];
  toppings: Topping[];
}
