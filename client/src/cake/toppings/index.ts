import type { ToppingType } from '@sweet/shared';
import { cherry } from './cherry';
import { chocolate } from './chocolate';
import type { ToppingDef } from './define';
import { donut } from './donut';
import { flower } from './flower';
import { macaron } from './macaron';
import { numbers } from './numbers';
import { sprinkles } from './sprinklePinch';
import { star } from './star';
import { strawberry } from './strawberry';

export const toppingDefs: Record<ToppingType, ToppingDef> = {
  strawberry, cherry, macaron, donut, chocolate, flower, star, sprinkles, numbers,
};
export type { ToppingDef };
