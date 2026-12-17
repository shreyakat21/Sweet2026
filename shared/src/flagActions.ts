import { MAX_FLAG_TEXT, MAX_FLAGS, TIER_RADII } from './constants';
import { clampAnchor, resolveAnchor } from './surface';
import type { Anchor, Cake, Flag } from './types';

export type FlagAction =
  | { type: 'flag:add'; flag: Flag }
  | { type: 'flag:move'; id: string; anchor: Anchor }
  | { type: 'flag:edit'; id: string; text: string }
  | { type: 'flag:remove'; id: string };

/** Closest two flag sticks may stand, in scene units. */
export const FLAG_GAP = 0.46;

type Body = Pick<Cake, 'shape' | 'tiers'>;

/** Tidy flag text: single spaces, no line breaks, at most 40 characters. */
export const cleanFlagText = (text: string): string =>
  [...text.replace(/\s+/g, ' ').trim()].slice(0, MAX_FLAG_TEXT).join('').trim();

const gap = (cake: Body, a: Anchor, b: Anchor): number => {
  const p = resolveAnchor(cake.shape, a).position;
  const q = resolveAnchor(cake.shape, b).position;
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/** The open spot nearest to where a flag was dropped, so flags don't pile up. */
export function openSpot(cake: Body, taken: Anchor[], wanted: Anchor): Anchor {
  const start = clampAnchor(cake.tiers.length, wanted);
  const room = (a: Anchor) => taken.reduce((min, t) => Math.min(min, gap(cake, a, t)), Infinity);
  if (room(start) >= FLAG_GAP) return start;

  let best = start;
  let score = Infinity;
  for (let tier = 0; tier < cake.tiers.length; tier++) {
    const around = Math.round(36 * TIER_RADII[tier]!);
    for (const face of ['top', 'side'] as const) {
      for (const v of face === 'top' ? [0, 0.25, 0.5, 0.7, 0.82, 0.92] : [0.3, 0.6, 0.85]) {
        for (let i = 0; i < around; i++) {
          const a = clampAnchor(cake.tiers.length, { tier, face, u: start.u + i / around, v });
          const space = room(a);
          // A full cake settles for the roomiest spot instead.
          const s = space >= FLAG_GAP ? gap(cake, a, start) + (face === start.face ? 0 : 0.2) : 100 - space;
          if (s < score) {
            score = s;
            best = a;
          }
        }
      }
    }
  }
  return best;
}

/** Keep flags standing after the cake underneath them changes. */
export function settleFlags(cake: Body, flags: Flag[]): Flag[] {
  let changed = false;
  const placed: Flag[] = [];
  for (const flag of flags) {
    const anchor = openSpot(cake, placed.map((f) => f.anchor), flag.anchor);
    const { tier, face, u, v } = flag.anchor;
    const same = anchor.tier === tier && anchor.face === face && anchor.u === u && anchor.v === v;
    if (!same) changed = true;
    placed.push(same ? flag : { ...flag, anchor });
  }
  return changed ? placed : flags;
}

/** The one set of flag rules. Players can only touch their own flags. */
export function applyFlagAction(cake: Body, flags: Flag[], action: FlagAction, playerId: string): Flag[] {
  if (action.type === 'flag:add') {
    const text = cleanFlagText(action.flag.text);
    if (!text || flags.length >= MAX_FLAGS || flags.some((f) => f.id === action.flag.id)) return flags;
    const anchor = openSpot(cake, flags.map((f) => f.anchor), action.flag.anchor);
    return [...flags, { ...action.flag, text, anchor, playerId }];
  }
  const flag = flags.find((f) => f.id === action.id);
  if (!flag || flag.playerId !== playerId) return flags;
  if (action.type === 'flag:remove') return flags.filter((f) => f !== flag);
  let next = flag;
  if (action.type === 'flag:edit') {
    const text = cleanFlagText(action.text);
    if (!text || text === flag.text) return flags;
    next = { ...flag, text };
  } else {
    next = { ...flag, anchor: openSpot(cake, flags.filter((f) => f !== flag).map((f) => f.anchor), action.anchor) };
  }
  return flags.map((f) => (f === flag ? next : f));
}
