export const MAX_TIERS = 3;
export const MAX_TOPPINGS = 120;
export const MAX_FLAGS = 20;
export const MAX_FLAG_TEXT = 40;
export const MAX_NAME = 16;

/** Outer radius of each tier in scene units, bottom first. */
export const TIER_RADII = [1.5, 1.08, 0.68] as const;
export const TIER_HEIGHT = 0.82;
/** How far the rounded top and bottom edges of a tier are inset. */
export const TIER_BEVEL = 0.12;
