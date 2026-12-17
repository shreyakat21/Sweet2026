/** Frame time that can't go backwards, or jump after a stall or a hidden tab. */
export const tick = (delta: number): number => Math.min(Math.max(delta, 0), 1 / 30);
