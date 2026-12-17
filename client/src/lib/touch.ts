/** True where a finger is the main pointer. */
export const touch = window.matchMedia('(pointer: coarse)').matches;
/** "Click" or "Tap", whichever fits the device. */
export const press = touch ? 'Tap' : 'Click';
