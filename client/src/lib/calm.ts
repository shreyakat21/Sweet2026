const query = window.matchMedia('(prefers-reduced-motion: reduce)');

/** True for players who asked their device for less motion. */
export const calm = (): boolean => query.matches;
