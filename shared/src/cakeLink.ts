import { cleanFlagText } from './flagActions';
import { cleanName, parseSavedCake, type SavedCake } from './savedCake';
import { frostingColors, playerColors } from './tokens';
import { CANDLES, DRIPS, FLAVORS, FROSTINGS, PLATES, SHAPES, TOPPINGS, type Anchor } from './types';

/*
 * Packs a whole finished cake into a short piece of text for a link, so sharing needs no storage.
 * Links that are already out there must keep working: things are stored by their place in the lists
 * in types.ts and tokens.ts, so only ever add to the end of those. For any other change to the
 * layout, raise VERSION and keep reading the old one. A test holds on to a real link to check.
 */
const VERSION = 1;
const FROSTING_COLORS = Object.keys(frostingColors);
const PLAYER_COLORS = Object.keys(playerColors);
/** Toppings besides sprinkles only use their seed to pick one of a few looks, so a byte is plenty. */
const LOOKS = 240;
const MINUTE = 60_000;
/** Far longer than the fullest cake. */
const MAX_PACKED = 12_000;
const LINK_ID = 'link-';

class Writer {
  bytes: number[] = [];
  byte(n: number) { this.bytes.push(n & 255); }
  short(n: number) { this.byte(n >> 8); this.byte(n); }
  long(n: number) { this.short(n >>> 16); this.short(n); }
  /** Position in a list. */
  pick(list: readonly string[], v: string) { this.byte(Math.max(0, list.indexOf(v))); }
  text(s: string) {
    const utf8 = new TextEncoder().encode(s);
    this.byte(utf8.length);
    this.bytes.push(...utf8);
  }
}

class Reader {
  at = 0;
  constructor(private bytes: Uint8Array) {}
  byte(): number {
    if (this.at >= this.bytes.length) throw new Error('The link ends early');
    return this.bytes[this.at++]!;
  }
  short() { return this.byte() * 256 + this.byte(); }
  long() { return this.short() * 65536 + this.short(); }
  /** Undefined for something this version doesn't know, which the parser then refuses. */
  pick(list: readonly string[]) { return list[this.byte()]; }
  text() {
    const size = this.byte();
    if (this.at + size > this.bytes.length) throw new Error('The link ends early');
    this.at += size;
    return new TextDecoder().decode(this.bytes.subarray(this.at - size, this.at));
  }
  list<T>(read: (i: number) => T): T[] { return Array.from({ length: this.byte() }, (_, i) => read(i)); }
}

const around = (u: number) => Math.round(u * 65536) & 65535;
/** Tier, side, and whose it is, in the low four bits of a byte. */
const place = (a: Anchor, owner: number) => a.tier | (a.face === 'side' ? 4 : 0) | (owner << 3);
const face = (bits: number): Anchor['face'] => (bits & 4 ? 'side' : 'top');

/** Catches links that were cut short or mistyped. */
const checksum = (bytes: Iterable<number>): number => {
  let sum = 7;
  for (const b of bytes) sum = (sum * 31 + b) % 65521;
  return sum;
};

export function packCake({ cake, flags, bakers, candle, savedAt }: Omit<SavedCake, 'id' | 'version' | 'thumbnail'>): string {
  const w = new Writer();
  const owner = (id: string) => (bakers[1]?.id === id ? 1 : 0);
  w.byte(VERSION);
  w.long(Math.floor(savedAt / MINUTE));
  w.long(cake.seed);
  w.pick(PLATES, cake.plate);
  w.pick(SHAPES, cake.shape);
  w.pick(CANDLES, candle);
  w.byte(Math.min(bakers.length, 2));
  for (const b of bakers.slice(0, 2)) {
    w.pick(PLAYER_COLORS, b.color);
    w.text(cleanName(b.name));
  }
  w.byte(cake.tiers.length);
  for (const t of cake.tiers) {
    w.pick(FLAVORS, t.flavor);
    w.pick(FROSTINGS, t.frosting);
    w.pick(FROSTING_COLORS, t.frostingColor);
    w.pick(DRIPS, t.drip);
  }
  w.byte(cake.toppings.length);
  for (const t of cake.toppings) {
    w.byte((TOPPINGS.indexOf(t.type) << 4) | place(t.anchor, owner(t.addedBy)));
    w.short(around(t.anchor.u));
    w.byte(Math.round(t.anchor.v * 255));
    w.byte(Math.round((t.rotation / (Math.PI * 2)) * 256));
    if (t.type === 'sprinkles') w.long(t.seed);
    else w.byte(t.seed % LOOKS);
  }
  w.byte(flags.length);
  for (const f of flags) {
    w.byte((PLAYER_COLORS.indexOf(f.color) << 4) | place(f.anchor, owner(f.playerId)));
    w.short(around(f.anchor.u));
    w.short(Math.round(f.anchor.v * 65535));
    w.text(cleanFlagText(f.text));
  }
  w.short(checksum(w.bytes));
  // Chat apps can leave a closing - or _ out of a link, so always end with a digit.
  return `${btoa(String.fromCharCode(...w.bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}0`;
}

/** The cake in a link, checked like any other cake we didn't make ourselves. Null if it can't be read. */
export function unpackCake(packed: string): SavedCake | null {
  if (packed.length > MAX_PACKED || !/^[\w-]+0$/.test(packed)) return null;
  try {
    const raw = atob(packed.slice(0, -1).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    const body = bytes.subarray(0, -2);
    const r = new Reader(body);
    if (checksum(body) !== new Reader(bytes.subarray(-2)).short() || r.byte() !== VERSION) return null;
    const savedAt = r.long() * MINUTE;
    const seed = r.long();
    const plate = r.pick(PLATES);
    const shape = r.pick(SHAPES);
    const candle = r.pick(CANDLES);
    const bakers = r.list((i) => ({ id: `baker-${i}`, color: r.pick(PLAYER_COLORS), name: r.text() }));
    const tiers = r.list(() => ({ flavor: r.pick(FLAVORS), frosting: r.pick(FROSTINGS), frostingColor: r.pick(FROSTING_COLORS), drip: r.pick(DRIPS) }));
    const toppings = r.list((i) => {
      const bits = r.byte();
      const type = TOPPINGS[bits >> 4];
      return {
        id: `topping-${i}`, type, addedBy: `baker-${(bits >> 3) & 1}`,
        anchor: { tier: bits & 3, face: face(bits), u: r.short() / 65536, v: r.byte() / 255 },
        rotation: (r.byte() / 256) * Math.PI * 2,
        seed: type === 'sprinkles' ? r.long() : r.byte(),
      };
    });
    const flags = r.list((i) => {
      const bits = r.byte();
      return {
        id: `flag-${i}`, color: PLAYER_COLORS[bits >> 4], playerId: `baker-${(bits >> 3) & 1}`,
        anchor: { tier: bits & 3, face: face(bits), u: r.short() / 65536, v: r.short() / 65535 }, text: r.text(),
      };
    });
    return parseSavedCake({ version: 1, id: LINK_ID + packed.slice(-12), savedAt, bakers, cake: { seed, plate, shape, tiers, toppings }, flags, candle, thumbnail: '' });
  } catch { return null; }
}

/** True for a cake that arrived in a link, rather than from this device's shelf. */
export const fromLink = (cake: Pick<SavedCake, 'id'>): boolean => cake.id.startsWith(LINK_ID);
