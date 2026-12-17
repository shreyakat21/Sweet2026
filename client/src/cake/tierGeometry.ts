import type * as THREE from 'three';
import {
  outlineAt, perimeter, seededRandom, TIER_BEVEL, TIER_HEIGHT, tierRadius,
  type OutlinePoint, type Shape, type Vec3,
} from '@sweet/shared';
import { loft, noise3 } from '../lib/geometry';

const H = TIER_HEIGHT;

/** Keep built geometry, so flipping between shapes and styles is instant and nothing leaks. */
function remember<A extends (string | number)[], R>(build: (...args: A) => R): (...args: A) => R {
  const cache = new Map<string, R>();
  return (...args) => {
    const key = args.join('|');
    let hit = cache.get(key);
    if (hit === undefined) {
      hit = build(...args);
      cache.set(key, hit);
    }
    return hit;
  };
}

function columns(shape: Shape, radius: number, n: number): OutlinePoint[] {
  return Array.from({ length: n }, (_, i) => outlineAt(shape, radius, i / n));
}

interface ProfileRow {
  /** Distance moved inward from the outline. */
  inset: number;
  y: number;
  /** 1 on the outline, 0 at the center: closes the top. */
  spread: number;
}

/** Rounded slab profile: bevelled bottom edge, side, bevelled top edge, flat cap. */
function slabProfile(y0: number, y1: number, bottom: number, top: number, inset = 0, sideRows = 12): ProfileRow[] {
  const rows: ProfileRow[] = [];
  const arc = 6;
  for (let i = 0; i <= arc; i++) {
    const a = (i / arc) * (Math.PI / 2);
    rows.push({ inset: inset + bottom * (1 - Math.sin(a)), y: y0 + bottom * (1 - Math.cos(a)), spread: 1 });
  }
  for (let i = 1; i < sideRows; i++) {
    rows.push({ inset, y: y0 + bottom + ((y1 - top - y0 - bottom) * i) / sideRows, spread: 1 });
  }
  for (let i = 0; i <= arc; i++) {
    const a = (i / arc) * (Math.PI / 2);
    rows.push({ inset: inset + top * (1 - Math.cos(a)), y: y1 - top + top * Math.sin(a), spread: 1 });
  }
  for (const spread of [0.96, 0.85, 0.65, 0.4, 0.2, 0]) rows.push({ inset: inset + top, y: y1, spread });
  return rows;
}

function slab(
  shape: Shape, radius: number, rows: ProfileRow[], cols: number,
  bump: (p: Vec3, row: ProfileRow) => number,
): THREE.BufferGeometry {
  const ring = columns(shape, radius, cols);
  return loft(cols, rows.length, (i, j) => {
    const o = ring[i]!;
    const r = rows[j]!;
    const base: Vec3 = [(o.x - o.nx * r.inset) * r.spread, r.y, (o.z - o.nz * r.inset) * r.spread];
    const b = bump(base, r);
    if (r.spread < 1) return [base[0], base[1] + b * 0.5 * r.spread, base[2]];
    return [base[0] + o.nx * b, base[1], base[2] + o.nz * b];
  });
}

/** Puffy, slightly hand-spread buttercream shell. */
export const smoothShell = remember((shape: Shape, tier: number): THREE.BufferGeometry => {
  return slab(shape, tierRadius(tier), slabProfile(0, H, 0.06, TIER_BEVEL, 0, 24), 200, ([x, y, z], row) => {
    const puff = Math.sin((y / H) * Math.PI) * 0.02;
    const knife = row.spread === 1 ? Math.sin(y * 46 + noise3(x * 1.4, 0, z * 1.4) * 2.2) * 0.0045 : 0;
    return puff + knife + noise3(x * 2.2 + 9, y * 3, z * 2.2 + tier * 5) * 0.012;
  });
});

/** Alternating sponge and cream layers for a naked cake. */
export const nakedLayers = remember((shape: Shape, tier: number) => {
  const r = tierRadius(tier);
  const cream = 0.06;
  const sponge = (H - cream * 3) / 3;
  const out = { sponge: [] as THREE.BufferGeometry[], cream: [] as THREE.BufferGeometry[] };
  for (let k = 0; k < 3; k++) {
    const y0 = k * (sponge + cream);
    const y1 = y0 + sponge;
    out.sponge.push(
      slab(shape, r, slabProfile(y0, y1, 0.035, 0.035, 0.05, 6), 420, ([x, y, z]) =>
        noise3(x * 9, y * 12 + k * 7, z * 9) * 0.012 + noise3(x * 24, y * 26, z * 24) * 0.008),
    );
    out.cream.push(
      slab(shape, r, slabProfile(y1 - 0.015, y1 + cream + (k < 2 ? 0.015 : 0), 0.035, 0.035, 0.035, 3), 320, ([x, , z]) =>
        noise3(x * 3.2, k * 11 + tier, z * 3.2) * 0.028),
    );
  }
  return out;
});

/** Wavy ribbons stacked around the side, each flaring out at its lower edge. */
export const ruffleRibbons = remember((shape: Shape, tier: number): THREE.BufferGeometry[] => {
  const cols = 480;
  const r = tierRadius(tier);
  const ring = columns(shape, r, cols);
  const waves = Math.round(perimeter(shape, r) * 2.9);
  const bands = 5;
  const step = (H - 0.05) / bands;
  return Array.from({ length: bands }, (_, k) => {
    const rows = 7;
    const top = (k + 1) * step + 0.05;
    const phase = k * 2.1;
    return loft(cols, rows, (i, j) => {
      const o = ring[i]!;
      const u = (i / cols) * Math.PI * 2;
      const t = 1 - j / (rows - 1); // 1 at the loose lower edge
      const wave = Math.sin(u * waves + phase + Math.sin(u * 5 + k) * 0.5);
      const out = 0.004 + t ** 1.25 * (0.085 + wave * 0.05);
      const y = top - t * step * 1.28 + t * t * wave * 0.018;
      return [o.x + o.nx * out, Math.max(0.01, y), o.z + o.nz * out];
    });
  });
});

/**
 * Glaze poured over the top, with rounded drips of uneven length. `lift` holds the
 * drips out from the side so they run over raised frosting such as ruffles.
 */
export const dripGeometry = remember((shape: Shape, tier: number, seed: number, lift: number): THREE.BufferGeometry => {
  const rand = seededRandom(seed * 31 + tier * 977 + 5);
  const cols = 720;
  const r = tierRadius(tier);
  const ring = columns(shape, r, cols);
  const length = perimeter(shape, r);

  const count = Math.max(8, Math.round(length / 0.3));
  const drops = Array.from({ length: count }, (_, i) => ({
    at: ((i + 0.5 + (rand() - 0.5) * 0.35) / count) * length,
    half: 0.072 + rand() * 0.04,
    len: 0.14 + rand() ** 1.4 * 0.4,
  }));
  // For each column: how far the glaze runs, and how thick it is there.
  const run = new Float32Array(cols);
  const body = new Float32Array(cols);
  for (let i = 0; i < cols; i++) {
    const s = (i / cols) * length;
    let best = 0;
    let thick = 0;
    for (const d of drops) {
      let dist = Math.abs(s - d.at);
      dist = Math.min(dist, length - dist) / d.half;
      if (dist < 1) {
        const round = Math.sqrt(1 - dist * dist);
        best = Math.max(best, d.len - d.half * (1 - round));
        thick = Math.max(thick, round);
      } else if (dist < 1.9) {
        // Concave fillet where a drip meets the rim.
        const f = 1 - (dist - 1) / 0.9;
        best = Math.max(best, 0.085 * f * f);
      }
    }
    run[i] = 0.075 + best;
    body[i] = thick;
  }

  const bevel = TIER_BEVEL;
  const side = 16;
  const arc = 7;
  const caps = [1, 0.97, 0.88, 0.7, 0.4, 0];
  const film = 0.042;
  return loft(cols, side + arc + caps.length, (i, j) => {
    const o = ring[i]!;
    if (j < side) {
      const t = 1 - j / side; // 1 at the drip's tip, 0 at the rim
      const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2));
      const belly = film + body[i]! * (0.04 + 0.03 * Math.exp(-(((t - 0.78) / 0.2) ** 2)));
      const fall = t * run[i]!;
      const out = belly * tip - (1 - tip) * 0.012 + lift * Math.min(1, fall / 0.12) * (0.55 + 0.45 * tip);
      return [o.x + o.nx * out, H - bevel - fall, o.z + o.nz * out];
    }
    if (j < side + arc) {
      const a = ((j - side) / arc) * (Math.PI / 2);
      const R = bevel + film + body[i]! * 0.04 * Math.cos(a);
      const x = -bevel + R * Math.cos(a);
      return [o.x + o.nx * x, H - bevel + R * Math.sin(a), o.z + o.nz * x];
    }
    const spread = caps[j - side - arc]!;
    return [(o.x - o.nx * bevel) * spread, H + film, (o.z - o.nz * bevel) * spread];
  });
});

/** A piped swirl: twisted star-shaped peaks, like a meringue kiss. */
export function rosetteGeometry(): THREE.BufferGeometry {
  const rows = 16;
  const cols = 48;
  return loft(cols, rows, (i, j) => {
    const a = (i / cols) * Math.PI * 2;
    const t = j / (rows - 1);
    const coil = t * 2.2;
    const bulge = Math.sin((coil % 1) * Math.PI) ** 0.7 * 0.1 * (1 - t);
    const env = (1 - t ** 1.25) ** 0.9 * (1.0 + 0.14 * Math.min(1, t * 6));
    const ridge = 1.06 - 0.34 * (1 - Math.abs(Math.sin(a * 3 + t * 3.4))) ** 1.6;
    const rr = (env + bulge) * ridge;
    const lean = t ** 3 * 0.08;
    return [Math.cos(a) * rr + lean, t * 1.2, Math.sin(a) * rr];
  });
}

/** Simple invisible stand-in for a tier, used to find where the pointer lands. */
export const hitGeometry = remember((shape: Shape, tier: number): THREE.BufferGeometry => {
  const ring = columns(shape, tierRadius(tier), 96);
  const rows: [number, number][] = [[1, 0], [1, H], [0, H]];
  return loft(96, 3, (i, j) => {
    const [spread, y] = rows[j]!;
    return [ring[i]!.x * spread, y, ring[i]!.z * spread];
  });
});
