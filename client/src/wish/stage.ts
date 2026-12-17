import { anchorFromPoint, resolveAnchor, tierRadius, type Anchor, type Cake, type Flag, type Topping } from '@sweet/shared';
import { placeOn } from '../cake/placement';

export type CandleStyle = 'numbers' | 'striped';

/** Candle size for the top tier it stands on. */
export const candleScale = (cake: Pick<Cake, 'tiers'>, style: CandleStyle): number =>
  style === 'numbers' ? Math.min(1.7, tierRadius(cake.tiers.length - 1) * 1.55) : 1.35;

/** Room the candle needs to each side of the middle. */
const candleWidth = (cake: Cake, style: CandleStyle): number => (style === 'numbers' ? 0.6 * candleScale(cake, style) : 0.36);

export const candleBase = (cake: Cake): number =>
  placeOn(cake, { tier: cake.tiers.length - 1, face: 'top', u: 0, v: 0 }).position[1];

const onTop = (cake: Cake, a: Anchor) => a.tier === cake.tiers.length - 1 && a.face === 'top';

/** The angle around the cake where the fewest flags cover the candle. */
export function clearestView(cake: Cake, flags: Flag[], style: CandleStyle): number {
  const half = candleWidth(cake, style);
  const sticks = flags.filter((f) => onTop(cake, f.anchor)).map((f) => resolveAnchor(cake.shape, f.anchor).position);
  let best = 0;
  let score = Infinity;
  for (let i = 0; i < 32; i++) {
    // Try the front first, then further and further around each way.
    const angle = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 16;
    let s = Math.abs(angle) * 0.12;
    for (const [x, , z] of sticks) {
      const side = x * Math.cos(angle) - z * Math.sin(angle);
      const near = x * Math.sin(angle) + z * Math.cos(angle);
      // Cloth hangs to the right of its stick, about one unit wide.
      const across = side > -half - 1.05 && side < half + 0.05;
      if (across) s += near > -0.1 ? 1 + near : 0.2;
    }
    if (s < score) {
      score = s;
      best = angle;
    }
  }
  return best;
}

/** Scoot anything in the candle's spot out of its way. Only for show; the cake itself is unchanged. */
export function makeRoom<T extends Topping | Flag>(cake: Cake, items: T[], style: CandleStyle, angle: number): T[] {
  const w = candleWidth(cake, style);
  const d = style === 'numbers' ? 0.3 : w;
  const tier = cake.tiers.length - 1;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return items.map((item) => {
    if (!onTop(cake, item.anchor)) return item;
    const [x, y, z] = resolveAnchor(cake.shape, item.anchor).position;
    const side = x * cos - z * sin;
    const near = x * sin + z * cos;
    if (Math.abs(side) >= w || Math.abs(near) >= d) return item;
    // Flags always go behind, so their cloth can't cover the flame.
    const to = 'playerId' in item || near < 0 ? -d : d;
    const anchor = anchorFromPoint(cake.shape, cake.tiers.length, tier, 'top', [side * cos + to * sin, y, -side * sin + to * cos]);
    return { ...item, anchor };
  });
}
