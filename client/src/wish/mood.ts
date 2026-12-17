/** Room lighting for each part of the evening, as fractions of daytime. `veil` is how much violet dusk covers the bakery. */
export const moods = {
  build: { lights: 1, reflections: 1, room: 1, veil: 0 },
  wish: { lights: 0.2, reflections: 0.12, room: 0.2, veil: 0.6 },
  // Bright on the cake, dusky behind it so the fireworks stand out.
  celebrate: { lights: 0.72, reflections: 0.75, room: 0.26, veil: 0.66 },
} as const;

/** Seconds of darkness after the candle goes out, while the smoke curls up. */
export const HUSH = 1.5;

/** Light thrown by the latest firework. */
export const flash = { power: 0, color: '#ffffff' };
