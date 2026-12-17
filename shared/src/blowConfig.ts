/** Everything that decides what counts as blowing out the candle. Tweak freely. */
export const blowConfig = {
  /** How long a strong blow has to last, in milliseconds. */
  holdMs: 300,
  /** With "Blow together" on, how close together both blows must be. */
  togetherMs: 2000,
  /** Face analysis runs at most this often, in milliseconds. */
  faceEveryMs: 45,

  face: {
    /** How much each expression adds to the blow (each is 0..1 from MediaPipe). */
    pucker: 1,
    funnel: 1,
    cheekPuff: 0.35,
    /** Smiling and opening wide look a little like blowing, so they count against it. */
    smile: -0.6,
    openWide: -0.5,
    /** Score above your resting face that counts as a full-strength blow. */
    full: 0.5,
    /** Highest resting score we adjust for. */
    maxRest: 0.45,
  },

  mic: {
    /** Only low rumble counts: breath on a mic is mostly below this, in Hz. */
    maxHz: 350,
    /** Loudness (0..1) above the room's background that counts as a full-strength blow. */
    full: 0.4,
    maxRest: 0.5,
  },
} as const;
