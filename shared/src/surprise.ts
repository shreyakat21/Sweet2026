import { MAX_TIERS } from './constants';
import { seededRandom } from './random';
import { perimeter, tierRadius } from './surface';
import type { FrostingColor } from './tokens';
import type { Cake, DripType, Flavor, FrostingStyle, Plate, Shape, Tier, Topping, ToppingType } from './types';

/** Ingredients that look good together. */
interface Recipe {
  colors: FrostingColor[];
  flavors: Flavor[];
  drip: Exclude<DripType, 'none'>;
  toppings: ToppingType[];
  /** Small things for the sides. */
  trim: ToppingType[];
}

const recipes: Recipe[] = [
  { colors: ['strawberry', 'buttercream', 'snow'], flavors: ['strawberry', 'vanilla'], drip: 'strawberry', toppings: ['strawberry', 'flower', 'macaron'], trim: ['flower', 'sprinkles'] },
  { colors: ['mint', 'snow', 'buttercream'], flavors: ['matcha', 'vanilla'], drip: 'chocolate', toppings: ['cherry', 'macaron', 'chocolate'], trim: ['flower', 'star'] },
  { colors: ['lavender', 'strawberry', 'snow'], flavors: ['funfetti', 'vanilla'], drip: 'strawberry', toppings: ['macaron', 'flower', 'donut'], trim: ['flower', 'star'] },
  { colors: ['cocoa', 'buttercream', 'peach'], flavors: ['chocolate', 'vanilla'], drip: 'chocolate', toppings: ['strawberry', 'chocolate', 'cherry'], trim: ['star', 'sprinkles'] },
  { colors: ['sky', 'snow', 'lavender'], flavors: ['vanilla', 'funfetti'], drip: 'caramel', toppings: ['donut', 'star', 'macaron'], trim: ['star', 'sprinkles'] },
  { colors: ['peach', 'buttercream', 'strawberry'], flavors: ['vanilla', 'strawberry'], drip: 'caramel', toppings: ['macaron', 'cherry', 'flower'], trim: ['flower', 'sprinkles'] },
  { colors: ['snow', 'strawberry', 'cocoa'], flavors: ['redVelvet', 'chocolate'], drip: 'chocolate', toppings: ['strawberry', 'cherry', 'star'], trim: ['star', 'sprinkles'] },
];

/** Space each topping gets along a ring, in scene units. */
const ROOM = 0.52;

export type Surprise = Pick<Cake, 'plate' | 'shape' | 'tiers' | 'toppings'>;

/** A finished-looking cake. The same seed always bakes the same one, so the server and both players agree. */
export function surpriseCake(seed: number, addedBy: string): Surprise {
  const rand = seededRandom(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const recipe = pick(recipes);
  const shape = pick<Shape>(['round', 'round', 'square', 'heart']);
  const plate = pick<Plate>(['plate', 'stand', 'stand', 'board', 'doily']);
  const count = Math.min(MAX_TIERS, pick([1, 2, 2, 3, 3]));
  const turn = Math.floor(rand() * recipe.colors.length);
  const dripped = Math.floor(rand() * count);
  const tiers = Array.from({ length: count }, (_, i): Tier => ({
    flavor: pick(recipe.flavors),
    frosting: pick<FrostingStyle>(i === dripped ? ['smooth', 'smooth', 'ruffles'] : ['smooth', 'rosettes', 'ruffles', 'rosettes']),
    frostingColor: recipe.colors[(turn + i) % recipe.colors.length]!,
    drip: i === dripped ? recipe.drip : 'none',
  }));

  const toppings: Topping[] = [];
  const add = (type: ToppingType, tier: number, face: 'top' | 'side', u: number, v: number) => toppings.push({
    id: `surprise-${seed}-${toppings.length}`, type, anchor: { tier, face, u: u % 1, v },
    rotation: rand() * Math.PI * 2, seed: Math.floor(rand() * 1e6), addedBy,
  });
  const first = Math.floor(rand() * recipe.toppings.length);
  for (let tier = 0; tier < count; tier++) {
    const isTop = tier === count - 1;
    // The middle of the top stays clear for the candle.
    const v = isTop ? 0.76 : 0.87;
    // An even number, so two kinds can take turns all the way around. Lower tiers leave space for flags.
    const around = perimeter(shape, tierRadius(tier)) * v;
    const n = Math.max(4, 2 * Math.floor(around / (isTop ? ROOM : ROOM * 1.5) / 2));
    const a = recipe.toppings[(first + tier) % recipe.toppings.length]!;
    const b = recipe.toppings[(first + tier + 1) % recipe.toppings.length]!;
    const shift = rand();
    for (let i = 0; i < n; i++) add(i % 2 ? b : a, tier, 'top', shift + i / n, v);
    // Drips already dress the side they're on.
    if (tier === dripped || rand() < 0.35) continue;
    const trim = pick(recipe.trim);
    const m = Math.round(perimeter(shape, tierRadius(tier)) / 1.05);
    const start = rand();
    for (let i = 0; i < m; i++) add(trim, tier, 'side', start + i / m, 0.46);
  }
  return { plate, shape, tiers, toppings };
}
