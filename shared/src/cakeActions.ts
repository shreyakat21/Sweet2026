import { MAX_TIERS, MAX_TOPPINGS } from './constants';
import { clampAnchor } from './surface';
import { applyFlagAction, settleFlags, type FlagAction } from './flagActions';
import { surpriseCake } from './surprise';
import type { Anchor, Cake, Flag, Plate, Shape, Tier, Topping } from './types';

export type CakeAction =
  | { type: 'plate'; plate: Plate }
  | { type: 'shape'; shape: Shape }
  | { type: 'tier:add'; tier: Tier }
  | { type: 'tier:remove' }
  | { type: 'tier:set'; tiers: number[]; patch: Partial<Tier> }
  | { type: 'topping:add'; topping: Topping }
  | { type: 'topping:update'; id: string; anchor?: Anchor; rotation?: number }
  | { type: 'topping:remove'; id: string }
  /** Swap in a ready-made cake. Flags stay, and one undo brings the old cake back. */
  | { type: 'surprise'; seed: number; by: string };

export const starterTier: Tier = { flavor: 'vanilla', frosting: 'smooth', frostingColor: 'strawberry', drip: 'none' };

export const newCake = (seed: number): Cake => ({
  seed, plate: 'plate', shape: 'round', tiers: [{ ...starterTier }], toppings: [],
});

/** Drop anything left hanging on a missing tier onto the one below. */
function settle(cake: Cake): Cake {
  let moved = false;
  const toppings = cake.toppings.map((t) => {
    const anchor = clampAnchor(cake.tiers.length, t.anchor);
    const same = anchor.tier === t.anchor.tier && anchor.u === t.anchor.u && anchor.v === t.anchor.v;
    if (same) return t;
    moved = true;
    return { ...t, anchor };
  });
  return moved ? { ...cake, toppings } : cake;
}

/** The one set of cake rules. Returns the same object when nothing changes. */
export function applyCakeAction(cake: Cake, action: CakeAction): Cake {
  switch (action.type) {
    case 'plate':
      return action.plate === cake.plate ? cake : { ...cake, plate: action.plate };
    case 'shape':
      return action.shape === cake.shape ? cake : { ...cake, shape: action.shape };
    case 'tier:add':
      if (cake.tiers.length >= MAX_TIERS) return cake;
      return settle({ ...cake, tiers: [...cake.tiers, { ...action.tier }] });
    case 'tier:remove':
      if (cake.tiers.length <= 1) return cake;
      return settle({ ...cake, tiers: cake.tiers.slice(0, -1) });
    case 'tier:set': {
      const entries = Object.entries(action.patch) as [keyof Tier, string][];
      const tiers = cake.tiers.map((t, i) =>
        action.tiers.includes(i) && entries.some(([k, v]) => t[k] !== v) ? { ...t, ...action.patch } : t);
      return tiers.some((t, i) => t !== cake.tiers[i]) ? { ...cake, tiers } : cake;
    }
    case 'topping:add': {
      const { topping } = action;
      if (cake.toppings.length >= MAX_TOPPINGS || cake.toppings.some((t) => t.id === topping.id)) return cake;
      return { ...cake, toppings: [...cake.toppings, { ...topping, anchor: clampAnchor(cake.tiers.length, topping.anchor) }] };
    }
    case 'topping:update': {
      const target = cake.toppings.find((t) => t.id === action.id);
      if (!target) return cake;
      const next = {
        ...target,
        anchor: action.anchor ? clampAnchor(cake.tiers.length, action.anchor) : target.anchor,
        rotation: action.rotation ?? target.rotation,
      };
      return { ...cake, toppings: cake.toppings.map((t) => (t === target ? next : t)) };
    }
    case 'topping:remove':
      if (!cake.toppings.some((t) => t.id === action.id)) return cake;
      return { ...cake, toppings: cake.toppings.filter((t) => t.id !== action.id) };
    case 'surprise':
      return settle({ ...cake, ...surpriseCake(action.seed, action.by) });
  }
}

/** Everything players make together. */
export interface Bake {
  cake: Cake;
  flags: Flag[];
}

/** One player's change, stored field by field so it can be undone on its own. */
export interface Edit {
  playerId: string;
  changes: { key: string; before: unknown; after: unknown }[];
}

/** Make one change under the rules. Returns the same object when nothing changes. */
export function applyAction(bake: Bake, action: CakeAction | FlagAction, playerId: string): Bake {
  const { cake, flags } = bake;
  if (action.type.startsWith('flag:')) {
    const next = applyFlagAction(cake, flags, action as FlagAction, playerId);
    return next === flags ? bake : { cake, flags: next };
  }
  const next = applyCakeAction(cake, action as CakeAction);
  return next === cake ? bake : { cake: next, flags: settleFlags(next, flags) };
}

type Flat = Map<string, unknown>;

function flatten({ cake, flags }: Bake): Flat {
  const flat: Flat = new Map<string, unknown>([['plate', cake.plate], ['shape', cake.shape]]);
  cake.tiers.forEach((t, i) => {
    for (const [field, value] of Object.entries(t)) flat.set(`tier:${i}:${field}`, value);
  });
  for (const t of cake.toppings) flat.set(`topping:${t.id}`, t);
  for (const f of flags) flat.set(`flag:${f.id}`, f);
  return flat;
}

function rebuild(flat: Flat, cake: Cake): Bake | null {
  const tiers: Partial<Tier>[] = [];
  const toppings: Topping[] = [];
  const flags: Flag[] = [];
  for (const [key, value] of flat) {
    const [kind, index, field] = key.split(':');
    if (kind === 'tier') (tiers[Number(index)] ??= {} as Partial<Tier>)[field as keyof Tier] = value as never;
    if (kind === 'topping') toppings.push(value as Topping);
    if (kind === 'flag') flags.push(value as Flag);
  }
  const whole = Array.from(tiers).every((t) => t && Object.keys(t).length === Object.keys(starterTier).length);
  if (!tiers.length || !whole) return null;
  const next = settle({
    ...cake, plate: flat.get('plate') as Plate, shape: flat.get('shape') as Shape, tiers: tiers as Tier[], toppings,
  });
  return { cake: next, flags: settleFlags(next, flags) };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function recordEdit(playerId: string, before: Bake, after: Bake): Edit {
  const a = flatten(before);
  const b = flatten(after);
  const keys = new Set([...a.keys(), ...b.keys()]);
  const changes = [...keys]
    .filter((key) => !same(a.get(key), b.get(key)))
    .map((key) => ({ key, before: a.get(key), after: b.get(key) }));
  return { playerId, changes };
}

/**
 * Undo a player's most recent edit, leaving alone any field someone else has
 * changed since. Edits with nothing left to undo are skipped.
 */
export function undoLast(bake: Bake, history: Edit[], playerId: string): Bake & { history: Edit[] } {
  const rest = [...history];
  for (let i = rest.length - 1; i >= 0; i--) {
    const edit = rest[i]!;
    if (edit.playerId !== playerId) continue;
    rest.splice(i, 1);
    const flat = flatten(bake);
    const live = edit.changes.filter((c) => same(flat.get(c.key), c.after));
    if (!live.length) continue;
    for (const c of live) {
      if (c.before === undefined) flat.delete(c.key);
      else flat.set(c.key, c.before);
    }
    const next = rebuild(flat, bake.cake);
    if (next) return { ...next, history: rest };
  }
  return { ...bake, history: rest };
}

/**
 * Set exactly the fields someone else's change touched, with no rules applied,
 * so every copy ends up the same. Anything untouched keeps its identity.
 */
export function applyChanges({ cake, flags }: Bake, changes: { key: string; after?: unknown }[]): Bake {
  const next = { ...cake };
  let planted = flags;
  const put = <T extends { id: string }>(list: T[], id: string, item: T | undefined): T[] => {
    if (!item) return list.filter((x) => x.id !== id);
    return list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? item : x)) : [...list, item];
  };
  for (const { key, after } of changes) {
    const [kind, name = '', field = ''] = key.split(':');
    if (kind === 'plate') next.plate = after as Plate;
    if (kind === 'shape') next.shape = after as Shape;
    if (kind === 'topping') next.toppings = put(next.toppings, name, (after ?? undefined) as Topping | undefined);
    if (kind === 'flag') planted = put(planted, name, (after ?? undefined) as Flag | undefined);
    if (kind === 'tier') {
      const tiers = [...next.tiers];
      const at = Number(name);
      // Tiers only come off the top, and lose every field at once.
      if (after === undefined || after === null) tiers.length = Math.min(tiers.length, at);
      else tiers[at] = { ...tiers[at], [field]: after } as Tier;
      next.tiers = tiers;
    }
  }
  return { cake: next, flags: planted };
}
