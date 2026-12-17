import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { tierBase, type Cake, type Flag as FlagData } from '@sweet/shared';
import { Flag } from '../flags/Flag';
import { CakeTier } from './CakeTier';
import { DropIn } from './DropIn';
import { Sprinkles } from './toppings/Sprinkles';
import { ToppingItem } from './ToppingItem';
import { Wobble } from './Wobble';

interface Props {
  cake: Cake;
  flags?: FlagData[];
  /** Flags to enlarge slightly, by id. */
  lively?: (string | null)[];
  /** Extra pieces attached to each flag's cloth. */
  onFlag?: (flag: FlagData) => ReactNode;
  /** Bump to make the cake wobble. */
  beat?: number;
  /** Outline colors by topping id. */
  outlines?: Record<string, string>;
  /** Interaction layers that should wobble along with the cake. */
  children?: ReactNode;
}

/** The whole cake, resting on y = 0. It builds up piece by piece when first shown. */
export function CakeModel({ cake, flags = [], lively = [], onFlag, beat = 0, outlines = {}, children }: Props) {
  const pinches = useMemo(() => cake.toppings.filter((t) => t.type === 'sprinkles'), [cake.toppings]);
  const solid = useMemo(() => cake.toppings.filter((t) => t.type !== 'sprinkles'), [cake.toppings]);
  const entrance = useRef(true);
  useEffect(() => { entrance.current = false; }, []);
  // Only the opening build-up is staggered; later additions drop straight in.
  const wait = (seconds: number) => (entrance.current ? seconds : 0);
  const settled = 0.3 + cake.tiers.length * 0.28;

  return (
    <Wobble beat={beat}>
      {cake.tiers.map((tier, i) => (
        <group key={i} position-y={tierBase(i)}>
          <DropIn delay={wait(0.2 + i * 0.28)} height={3} squash={0.2}>
            <CakeTier shape={cake.shape} index={i} tier={tier} seed={cake.seed} />
          </DropIn>
        </group>
      ))}
      <Sprinkles shape={cake.shape} tiers={cake.tiers} pinches={pinches} delay={wait(settled)} />
      {solid.map((t, i) => (
        <ToppingItem
          key={t.id} shape={cake.shape} tiers={cake.tiers} topping={t} outline={outlines[t.id]}
          delay={wait(settled + 0.15 + Math.min(i * 0.045, 1.2))}
        />
      ))}
      {flags.map((f, i) => (
        <Flag key={f.id} cake={cake} flag={f} lively={lively.includes(f.id)} delay={wait(settled + 1 + i * 0.15)}>
          {onFlag?.(f)}
        </Flag>
      ))}
      {children}
    </Wobble>
  );
}
