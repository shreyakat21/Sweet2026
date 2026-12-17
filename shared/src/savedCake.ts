import { MAX_FLAG_TEXT, MAX_FLAGS, MAX_NAME, MAX_TIERS, MAX_TOPPINGS } from './constants';
import { cleanFlagText, settleFlags } from './flagActions';
import { clampAnchor } from './surface';
import { frostingColors, playerColors } from './tokens';
import {
  CANDLES, DRIPS, FLAVORS, FROSTINGS, PLATES, SHAPES, TOPPINGS,
  type Anchor, type Cake, type CandleStyle, type Flag, type Player, type Tier, type Topping,
} from './types';

export type Baker = Pick<Player, 'id' | 'name' | 'color'>;

/** A finished cake, as it's kept in the gallery. */
export interface SavedCake {
  version: 1;
  id: string;
  savedAt: number;
  bakers: Baker[];
  cake: Cake;
  flags: Flag[];
  candle: CandleStyle;
  /** Small picture as a data URL. */
  thumbnail: string;
}

/** Tidy name: single spaces, at most 16 characters. */
export const cleanName = (name: string): string =>
  [...name.replace(/\s+/g, ' ').trim()].slice(0, MAX_NAME).join('').trim();

/** "Robin & Sam", or a stand-in when nobody signed. */
export const credit = (bakers: Pick<Player, 'name'>[]): string =>
  bakers.map((b) => cleanName(b.name)).filter(Boolean).join(' & ') || 'a mystery baker';

// Everything below reads data we can't trust: storage can be edited, and the network can send anything.

type Loose = Record<string, unknown>;
export const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);
const keyOf = <T extends object>(table: T, v: unknown): v is keyof T & string => typeof v === 'string' && Object.hasOwn(table, v);

export function parseAnchor(v: unknown, tiers: number): Anchor | null {
  if (!isObject(v) || !isNumber(v.tier) || !isNumber(v.u) || !isNumber(v.v)) return null;
  if (v.face !== 'top' && v.face !== 'side') return null;
  return clampAnchor(tiers, { tier: v.tier, face: v.face, u: v.u, v: v.v });
}

export function parseTier(v: unknown): Tier | null {
  if (!isObject(v) || !oneOf(FLAVORS, v.flavor) || !oneOf(FROSTINGS, v.frosting)) return null;
  if (!keyOf(frostingColors, v.frostingColor) || !oneOf(DRIPS, v.drip)) return null;
  return { flavor: v.flavor, frosting: v.frosting, frostingColor: v.frostingColor, drip: v.drip };
}

export function parseTopping(v: unknown, tiers: number): Topping | null {
  if (!isObject(v) || !isId(v.id) || !oneOf(TOPPINGS, v.type) || !isNumber(v.rotation) || !isNumber(v.seed) || !isId(v.addedBy)) return null;
  const anchor = parseAnchor(v.anchor, tiers);
  return anchor && { id: v.id, type: v.type, anchor, rotation: v.rotation, seed: v.seed, addedBy: v.addedBy };
}

function parseFlag(v: unknown, tiers: number): Flag | null {
  if (!isObject(v) || !isId(v.id) || !isId(v.playerId) || !keyOf(playerColors, v.color)) return null;
  const text = typeof v.text === 'string' && v.text.length <= MAX_FLAG_TEXT * 8 ? cleanFlagText(v.text) : '';
  const anchor = parseAnchor(v.anchor, tiers);
  return text && anchor ? { id: v.id, text, playerId: v.playerId, color: v.color, anchor } : null;
}

/** Keeps the good entries, dropping broken ones and repeated ids. */
function parseList<T extends { id: string }>(v: unknown, max: number, parse: (item: unknown) => T | null): T[] {
  const out = new Map<string, T>();
  for (const item of Array.isArray(v) ? v : []) {
    if (out.size >= max) break;
    const good = parse(item);
    if (good && !out.has(good.id)) out.set(good.id, good);
  }
  return [...out.values()];
}

export function parseCake(v: unknown): Cake | null {
  if (!isObject(v) || !isNumber(v.seed) || !oneOf(PLATES, v.plate) || !oneOf(SHAPES, v.shape)) return null;
  if (!Array.isArray(v.tiers) || !v.tiers.length || v.tiers.length > MAX_TIERS) return null;
  const tiers = v.tiers.map(parseTier);
  if (!tiers.every((t) => t !== null)) return null;
  const toppings = parseList(v.toppings, MAX_TOPPINGS, (t) => parseTopping(t, tiers.length));
  return { seed: v.seed, plate: v.plate, shape: v.shape, tiers, toppings };
}

export const parseFlags = (cake: Cake, v: unknown): Flag[] =>
  settleFlags(cake, parseList(v, MAX_FLAGS, (f) => parseFlag(f, cake.tiers.length)));

const parseBaker = (v: unknown): Baker | null =>
  isObject(v) && isId(v.id) && typeof v.name === 'string' && keyOf(playerColors, v.color)
    ? { id: v.id, name: cleanName(v.name), color: v.color } : null;

/** A saved cake that's safe to draw, or null if it can't be read. */
export function parseSavedCake(v: unknown): SavedCake | null {
  if (!isObject(v) || v.version !== 1 || !isId(v.id) || !isNumber(v.savedAt) || Math.abs(v.savedAt) > 8.64e15) return null;
  const cake = parseCake(v.cake);
  if (!cake) return null;
  return {
    version: 1, id: v.id, savedAt: v.savedAt, cake,
    bakers: parseList(v.bakers, 2, parseBaker),
    flags: parseFlags(cake, v.flags),
    candle: oneOf(CANDLES, v.candle) ? v.candle : 'numbers',
    thumbnail: typeof v.thumbnail === 'string' && v.thumbnail.startsWith('data:image/') ? v.thumbnail : '',
  };
}
