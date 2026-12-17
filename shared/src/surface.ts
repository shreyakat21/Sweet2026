import { TIER_HEIGHT, TIER_RADII } from './constants';
import type { Anchor, Shape } from './types';

export interface OutlinePoint {
  x: number;
  z: number;
  /** Outward unit normal in the horizontal plane. */
  nx: number;
  nz: number;
}

export type Vec3 = [number, number, number];

type P2 = [number, number];

const RESOLUTION = 720;
const cache = new Map<Shape, OutlinePoint[]>();

function rawOutline(shape: Shape): P2[] {
  const pts: P2[] = [];
  const n = 1440;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (shape === 'round') {
      pts.push([Math.cos(a), Math.sin(a)]);
    } else if (shape === 'square') {
      // Superellipse: a square with generously rounded corners.
      const c = Math.cos(a);
      const s = Math.sin(a);
      const p = 2 / 5.5;
      pts.push([Math.sign(c) * Math.abs(c) ** p * 0.92, Math.sign(s) * Math.abs(s) ** p * 0.92]);
    } else {
      // Classic heart curve, tip toward +z (the viewer). Starts on the right-hand side.
      const t = Math.PI / 2 + a;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      pts.push([hx / 14.6, -(hy + 1.5) / 14.6]);
    }
  }
  return pts;
}

/** Resample a closed polyline to `n` points evenly spaced by arc length. */
function resample(pts: P2[], n: number): P2[] {
  const lengths = [0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    lengths.push(lengths[i]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[pts.length]!;
  const out: P2[] = [];
  let seg = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / n) * total;
    while (lengths[seg + 1]! < target) seg++;
    const a = pts[seg]!;
    const b = pts[(seg + 1) % pts.length]!;
    const t = (target - lengths[seg]!) / (lengths[seg + 1]! - lengths[seg]! || 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Average neighbours along the outline; rounds off the heart's tip and cleft. */
function smooth(pts: P2[], window: number, passes: number): P2[] {
  let cur = pts;
  const n = pts.length;
  for (let p = 0; p < passes; p++) {
    cur = cur.map((_, i) => {
      let x = 0;
      let z = 0;
      for (let k = -window; k <= window; k++) {
        const q = cur[(i + k + n) % n]!;
        x += q[0];
        z += q[1];
      }
      const c = window * 2 + 1;
      return [x / c, z / c] as P2;
    });
  }
  return cur;
}

/** Unit-radius outline of a shape, evenly spaced, wound from +x toward +z. */
export function unitOutline(shape: Shape): OutlinePoint[] {
  const hit = cache.get(shape);
  if (hit) return hit;
  let pts = resample(rawOutline(shape), RESOLUTION);
  if (shape === 'heart') pts = resample(smooth(pts, 15, 3), RESOLUTION);
  const n = pts.length;
  const out = pts.map(([x, z], i) => {
    const a = pts[(i - 1 + n) % n]!;
    const b = pts[(i + 1) % n]!;
    const tx = b[0] - a[0];
    const tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1;
    return { x, z, nx: tz / l, nz: -tx / l };
  });
  cache.set(shape, out);
  return out;
}

/** Outline point and normal at fraction `u` around a tier of the given radius. */
export function outlineAt(shape: Shape, radius: number, u: number): OutlinePoint {
  const pts = unitOutline(shape);
  const f = (((u % 1) + 1) % 1) * pts.length;
  const i = Math.floor(f) % pts.length;
  const t = f - Math.floor(f);
  const a = pts[i]!;
  const b = pts[(i + 1) % pts.length]!;
  const nx = a.nx + (b.nx - a.nx) * t;
  const nz = a.nz + (b.nz - a.nz) * t;
  const l = Math.hypot(nx, nz) || 1;
  return {
    x: (a.x + (b.x - a.x) * t) * radius,
    z: (a.z + (b.z - a.z) * t) * radius,
    nx: nx / l,
    nz: nz / l,
  };
}

/** Length of the outline for a tier of the given radius. */
export function perimeter(shape: Shape, radius: number): number {
  const pts = unitOutline(shape);
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    sum += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return sum * radius;
}

export const tierRadius = (tier: number): number => TIER_RADII[Math.min(tier, TIER_RADII.length - 1)]!;
export const tierBase = (tier: number): number => tier * TIER_HEIGHT;

/** Position and normal of an anchor, relative to the bottom of the cake. */
export function resolveAnchor(shape: Shape, anchor: Anchor): { position: Vec3; normal: Vec3 } {
  const p = outlineAt(shape, tierRadius(anchor.tier), anchor.u);
  const base = tierBase(anchor.tier);
  if (anchor.face === 'top') {
    return { position: [p.x * anchor.v, base + TIER_HEIGHT, p.z * anchor.v], normal: [0, 1, 0] };
  }
  return { position: [p.x, base + anchor.v * TIER_HEIGHT, p.z], normal: [p.nx, 0, p.nz] };
}

/** How close to a tier's edges things may be placed, as fractions. */
const TOP_EDGE = 0.94;
const SIDE_MIN = 0.1;
const SIDE_MAX = 0.88;
/** Clearance kept around the foot of the tier above. */
const TIER_GAP = 0.08;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Keep an anchor on a surface that exists and isn't hidden under the next tier. */
export function clampAnchor(tierCount: number, anchor: Anchor): Anchor {
  const tier = clamp(Math.round(anchor.tier), 0, tierCount - 1);
  const u = anchor.u >= 0 && anchor.u < 1 ? anchor.u : ((anchor.u % 1) + 1) % 1;
  if (anchor.face === 'side') return { tier, face: 'side', u, v: clamp(anchor.v, SIDE_MIN, SIDE_MAX) };
  // Tiers share an outline at different scales, so the covered area is a plain ratio.
  const covered = tier < tierCount - 1 ? (tierRadius(tier + 1) + TIER_GAP) / tierRadius(tier) : 0;
  return { tier, face: 'top', u, v: clamp(anchor.v, covered, TOP_EDGE) };
}

/** Turn a point on a tier's surface (relative to the bottom of the cake) into an anchor. */
export function anchorFromPoint(shape: Shape, tierCount: number, tier: number, face: Anchor['face'], point: Vec3): Anchor {
  const pts = unitOutline(shape);
  const r = tierRadius(tier);
  const [x, y, z] = [point[0] / r, point[1], point[2] / r];
  const reach = Math.hypot(x, z);
  let best = 0;
  let score = -Infinity;
  pts.forEach((p, i) => {
    // On top, match the direction from the center. On the side, take the nearest outline point.
    const s = face === 'top' ? (p.x * x + p.z * z) / Math.hypot(p.x, p.z) : -Math.hypot(p.x - x, p.z - z);
    if (s > score) {
      score = s;
      best = i;
    }
  });
  const edge = pts[best]!;
  const v = face === 'top' ? reach / Math.hypot(edge.x, edge.z) : (y - tierBase(tier)) / TIER_HEIGHT;
  return clampAnchor(tierCount, { tier, face, u: best / pts.length, v });
}
