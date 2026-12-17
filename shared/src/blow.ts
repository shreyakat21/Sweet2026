import { blowConfig } from './blowConfig';

/** MediaPipe expression scores by name. */
export type FaceScores = Record<string, number | undefined>;

/** How much a face looks like it's blowing, before comparing with its resting look. */
export function faceScore(s: FaceScores): number {
  const { pucker, funnel, cheekPuff, smile, openWide } = blowConfig.face;
  const get = (name: string) => s[name] ?? 0;
  // People blow with lips either pushed tight or rounded, so take the stronger one.
  const lips = Math.max(pucker * get('mouthPucker'), funnel * get('mouthFunnel'));
  return Math.max(0, lips
    + cheekPuff * get('cheekPuff')
    + smile * (get('mouthSmileLeft') + get('mouthSmileRight')) / 2
    + openWide * Math.max(0, get('jawOpen') - 0.5) * 2);
}

/** Turns raw scores into 0..1 strength above a resting level it keeps learning. */
export function createStrength({ full, maxRest }: { full: number; maxRest: number }) {
  let rest: number | null = null;
  return (score: number): number => {
    const seen = Math.min(score, maxRest);
    // Settle down quickly, but creep up slowly so a long blow isn't mistaken for rest.
    rest = rest === null ? seen : rest + (seen - rest) * (seen < rest ? 0.3 : 0.004);
    return Math.min(1, Math.max(0, (score - rest) / full));
  };
}

export interface Breath {
  /** What the blow meter shows: 0 is nothing, 1 is out. */
  level: number;
  blown: boolean;
}

/** Tracks a blow over time. A full-strength blow has to last `holdMs`. */
export function createBreath(holdMs: number = blowConfig.holdMs) {
  let held = 0;
  let last: number | null = null;
  return (strength: number, now: number): Breath => {
    // Long gaps (a hidden tab, a lost face) don't count toward the hold.
    const dt = last === null ? 0 : Math.min(now - last, 120);
    last = now;
    held = strength >= 1 ? held + dt : Math.max(0, held - dt * 1.5);
    const blown = held >= holdMs;
    return { level: blown ? 1 : Math.min(strength, 1) * 0.7 + (held / holdMs) * 0.3, blown };
  };
}

/** Whether the blows so far (player id to time) put the candle out. */
export function candleOut(blows: Record<string, number>, players: string[], together: boolean, now: number): boolean {
  const fresh = players.filter((id) => {
    const at = blows[id];
    return at !== undefined && now - at <= blowConfig.togetherMs;
  });
  return together ? players.length > 0 && fresh.length === players.length : fresh.length > 0;
}
