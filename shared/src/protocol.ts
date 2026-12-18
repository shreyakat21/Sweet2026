import type { CakeAction, Edit } from './cakeActions';
import { MAX_FLAG_TEXT, MAX_TIERS } from './constants';
import type { FlagAction } from './flagActions';
import { cleanName, isId, isNumber, isObject, parseAnchor, parseCake, parseFlags, parseTier, parseTopping } from './savedCake';
import type { ChatLine, Reaction } from './social';
import { frostingColors, playerColors, type PlayerColor } from './tokens';
import {
  CANDLES, DRIPS, FLAVORS, FROSTINGS, PLATES, SHAPES, STEPS,
  type Anchor, type Cake, type CandleStyle, type Flag, type Phase, type Player, type Tier,
} from './types';

/** Letters for room codes. No vowels, so no accidental words, and nothing that looks like something else. */
export const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 4;
export const MAX_PLAYERS = 2;
/** Shortest wait between pointer updates, in milliseconds. */
export const POINTER_MS = 50;

export const cleanCode = (text: string): string =>
  [...text.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).slice(0, CODE_LENGTH).join('');

/** A player in a room, along with the step they're looking at. */
export interface RoomPlayer extends Player {
  step: number;
}

/** Everything both players see about a room, apart from the cake itself. */
export interface RoomInfo {
  code: string;
  players: RoomPlayer[];
  phase: Phase;
  /** The step both players are on. */
  step: number;
  /** Names this cake, so both players save it under the same entry. */
  bakeId: string;
  /** Furthest step anyone has opened. */
  reached: number;
  candle: CandleStyle;
  together: boolean;
  /** Who has said the cake is finished. */
  done: string[];
  /** Who wants to bake another. */
  again: string[];
  /** When each player last blew, by player id. */
  blows: Record<string, number>;
}

export interface BakeState {
  cake: Cake;
  flags: Flag[];
  /** Goes up by one with every change, so a missed one shows. */
  rev: number;
  /** How many changes each player could undo. */
  undos: Record<string, number>;
}

export type Change = Pick<Edit['changes'][number], 'key'> & { after?: unknown };

/** One accepted change, as the exact fields it set. `n` is the sender's own count of their changes. */
export interface BakeChange {
  by: string;
  n: number;
  rev: number;
  kind: CakeAction['type'] | FlagAction['type'] | 'undo';
  changes: Change[];
  undos: Record<string, number>;
}

/** What a player needs to take their seat, or take it back after losing the connection. */
export interface Seat {
  ok: true;
  you: string;
  token: string;
  /** Last change of theirs the server has dealt with. */
  lastN: number;
  room: RoomInfo;
  bake: BakeState;
  /** What's been said so far. */
  chat: ChatLine[];
  view: SharedView | null;
}

/** Where the camera is, in terms that mean the same on any screen. */
export interface View {
  azimuth: number;
  polar: number;
  /** Distance compared to the usual one for this step. */
  zoom: number;
}
export interface SharedView extends View {
  by: string;
  seq: number;
}

/** The server's answer to "am I up to date?" */
export interface Checkup {
  rev: number;
  lastN: number;
  room: RoomInfo;
  view: SharedView | null;
  /** The whole cake, when the player had missed something. */
  bake: BakeState | null;
}

/** A player's own copy of the room, for reopening it after the server restarts. */
export interface Keepsake {
  code: string;
  you: string;
  room: Pick<RoomInfo, 'players' | 'phase' | 'step' | 'bakeId' | 'reached' | 'candle' | 'together'>;
  cake: Cake;
  flags: Flag[];
}

export type SeatError = 'not-found' | 'full' | 'name' | 'gone' | 'slow-down' | 'busy';
export type SeatReply = Seat | { ok: false; error: SeatError };
type Reply = (reply: SeatReply) => void;

export interface Pointer {
  by: string;
  anchor: Anchor | null;
}

export const PHASE_MOVES = ['done', 'not-done', 'back', 'relight', 'again', 'not-again'] as const;
export type PhaseMove = (typeof PHASE_MOVES)[number];

export interface ClientEvents {
  'room:create': (ask: { name: string }, reply: Reply) => void;
  'room:join': (ask: { code: string; name: string }, reply: Reply) => void;
  'room:resume': (ask: { code: string; token: string }, reply: Reply) => void;
  /** Reopen a room the server has forgotten. */
  'room:restore': (ask: Keepsake, reply: Reply) => void;
  'room:leave': () => void;
  /** Asked every couple of seconds with the last `rev` seen, so nothing stays missed. */
  'room:check': (rev: number, reply: (checkup: Checkup | null) => void) => void;
  view: (view: View) => void;
  /** Which flag the camera has moved in on. */
  look: (flag: string | null) => void;
  'player:color': (color: PlayerColor) => void;
  'player:ready': (ready: boolean) => void;
  'player:step': (step: number) => void;
  'cake:update': (n: number, action: CakeAction) => void;
  'flag:add': (n: number, action: FlagAction) => void;
  'flag:move': (n: number, action: FlagAction) => void;
  'flag:edit': (n: number, action: FlagAction) => void;
  'flag:remove': (n: number, action: FlagAction) => void;
  'bake:undo': (n: number) => void;
  /** `done`: I'm finished. `back`: return to decorating. `relight`: another wish. `again`: a new cake. */
  'phase:advance': (to: PhaseMove) => void;
  'candle:style': (candle: CandleStyle) => void;
  'candle:together': (together: boolean) => void;
  'candle:blow': () => void;
  pointer: (anchor: Anchor | null) => void;
  react: (reaction: Reaction) => void;
  /** Answers true once it's been passed on. */
  'chat:say': (text: string, heard: (ok: boolean) => void) => void;
}

export interface ServerEvents {
  'room:state': (room: RoomInfo) => void;
  /** The same seat was opened somewhere else. */
  'room:replaced': () => void;
  'bake:changed': (change: BakeChange) => void;
  /** A change the rules didn't allow. */
  'bake:refused': (n: number) => void;
  /** A fresh cake for everyone. */
  'bake:reset': (bake: BakeState) => void;
  pointer: (pointer: Pointer) => void;
  view: (view: SharedView) => void;
  look: (flag: string | null) => void;
  react: (reaction: { by: string; reaction: Reaction }) => void;
  'chat:line': (line: ChatLine) => void;
}

// The network can send anything, so nothing is used until it has been through one of these.

const has = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

export const parseStep = (v: unknown): number | null => (isNumber(v) && Number.isInteger(v) && v >= 0 && v < STEPS.length ? v : null);
export const parseColor = (v: unknown): PlayerColor | null =>
  (typeof v === 'string' && Object.hasOwn(playerColors, v) ? (v as PlayerColor) : null);
export const parseCandle = (v: unknown): CandleStyle | null => (has(CANDLES, v) ? v : null);
export const parseMove = (v: unknown): PhaseMove | null => (has(PHASE_MOVES, v) ? v : null);

export function parseView(v: unknown): View | null {
  if (!isObject(v) || !isNumber(v.azimuth) || !isNumber(v.polar) || !isNumber(v.zoom)) return null;
  const within = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
  return { azimuth: v.azimuth % (Math.PI * 2), polar: within(v.polar, 0, Math.PI), zoom: within(v.zoom, 0.3, 2) };
}

/** A room worth reopening, or null when the copy can't be read. */
export function parseKeepsake(v: unknown): Keepsake | null {
  if (!isObject(v) || !isObject(v.room) || typeof v.code !== 'string' || !isId(v.you)) return null;
  const { room } = v;
  const cake = parseCake(v.cake);
  const step = parseStep(room.step);
  const reached = parseStep(room.reached);
  const candle = parseCandle(room.candle);
  const phase = room.phase;
  if (!cake || step === null || reached === null || !candle || !isId(room.bakeId)) return null;
  if (phase !== 'build' && phase !== 'wish' && phase !== 'celebrate') return null;
  if (!Array.isArray(room.players) || !room.players.length || room.players.length > MAX_PLAYERS) return null;
  const players: RoomPlayer[] = [];
  for (const p of room.players as unknown[]) {
    if (!isObject(p) || !isId(p.id) || typeof p.name !== 'string' || p.name.length > 200) return null;
    const name = cleanName(p.name);
    const color = parseColor(p.color);
    if (!name || !color || players.some((x) => x.id === p.id || x.color === color)) return null;
    players.push({ id: p.id, name, color, ready: true, connected: false, step });
  }
  if (!players.some((p) => p.id === v.you)) return null;
  return {
    code: cleanCode(v.code), you: v.you, cake, flags: parseFlags(cake, v.flags),
    room: { players, phase, step, bakeId: room.bakeId, reached, candle, together: room.together === true },
  };
}

function parsePatch(v: unknown): Partial<Tier> | null {
  if (!isObject(v)) return null;
  const patch: Partial<Tier> = {};
  for (const [key, value] of Object.entries(v)) {
    if (key === 'flavor' && has(FLAVORS, value)) patch.flavor = value;
    else if (key === 'frosting' && has(FROSTINGS, value)) patch.frosting = value;
    else if (key === 'drip' && has(DRIPS, value)) patch.drip = value;
    else if (key === 'frostingColor' && typeof value === 'string' && Object.hasOwn(frostingColors, value)) {
      patch.frostingColor = value as Tier['frostingColor'];
    } else return null;
  }
  return patch;
}

/** A well-formed cake action from `playerId`, who gets the credit for anything it adds. */
export function parseCakeAction(v: unknown, tiers: number, playerId: string): CakeAction | null {
  if (!isObject(v)) return null;
  switch (v.type) {
    case 'plate': return has(PLATES, v.plate) ? { type: 'plate', plate: v.plate } : null;
    case 'shape': return has(SHAPES, v.shape) ? { type: 'shape', shape: v.shape } : null;
    case 'tier:remove': return { type: 'tier:remove' };
    case 'tier:add': {
      const tier = parseTier(v.tier);
      return tier && { type: 'tier:add', tier };
    }
    case 'tier:set': {
      const patch = parsePatch(v.patch);
      if (!patch || !Array.isArray(v.tiers) || v.tiers.length > MAX_TIERS || !v.tiers.every((t) => Number.isInteger(t))) return null;
      return { type: 'tier:set', tiers: v.tiers as number[], patch };
    }
    case 'topping:add': {
      const topping = isObject(v.topping) ? parseTopping({ ...v.topping, addedBy: playerId }, tiers) : null;
      return topping && { type: 'topping:add', topping };
    }
    case 'topping:update': {
      if (!isId(v.id)) return null;
      const anchor = v.anchor === undefined ? undefined : parseAnchor(v.anchor, tiers);
      if (anchor === null || (v.rotation !== undefined && !isNumber(v.rotation))) return null;
      return { type: 'topping:update', id: v.id, ...(anchor && { anchor }), ...(v.rotation !== undefined && { rotation: v.rotation }) };
    }
    case 'topping:remove': return isId(v.id) ? { type: 'topping:remove', id: v.id } : null;
    case 'surprise': return isNumber(v.seed) && Number.isSafeInteger(v.seed) && v.seed >= 0 ? { type: 'surprise', seed: v.seed, by: playerId } : null;
    default: return null;
  }
}

const isText = (t: unknown): t is string => typeof t === 'string' && t.length <= MAX_FLAG_TEXT * 8;

/** A well-formed flag action. New flags always belong to whoever sent them, in their color. */
export function parseFlagAction(v: unknown, tiers: number, player: Pick<Player, 'id' | 'color'>): FlagAction | null {
  if (!isObject(v)) return null;
  if (v.type === 'flag:add') {
    if (!isObject(v.flag) || !isId(v.flag.id) || !isText(v.flag.text)) return null;
    const anchor = parseAnchor(v.flag.anchor, tiers);
    return anchor && { type: 'flag:add', flag: { id: v.flag.id, text: v.flag.text, anchor, playerId: player.id, color: player.color } };
  }
  if (!isId(v.id)) return null;
  if (v.type === 'flag:remove') return { type: 'flag:remove', id: v.id };
  if (v.type === 'flag:edit') return isText(v.text) ? { type: 'flag:edit', id: v.id, text: v.text } : null;
  if (v.type !== 'flag:move') return null;
  const anchor = parseAnchor(v.anchor, tiers);
  return anchor && { type: 'flag:move', id: v.id, anchor };
}
