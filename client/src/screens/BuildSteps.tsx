import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  DRIPS, FLAVORS, FROSTINGS, frostingColors, MAX_TIERS, MAX_TOPPINGS, PLATES, SHAPES, TOPPINGS,
  type DripType, type Flavor, type FrostingColor, type FrostingStyle, type Plate, type Shape, type Tier, type ToppingType,
} from '@sweet/shared';
import { toppingDefs } from '../cake/toppings';
import { press, touch } from '../lib/touch';
import { sound } from '../lib/sound';
import { toppingThumbs } from '../lib/toppingThumbs';
import { useGame, type Step } from '../store/game';
import { Chip } from '../ui/Chip';
import { OptionCard, Options } from '../ui/OptionCard';
import { PlateIcon } from '../ui/PlateIcon';
import { TierIcon } from '../ui/TierIcon';

const plateNames: Record<Plate, string> = { plate: 'Round plate', stand: 'Cake stand', board: 'Wooden board', doily: 'Doily' };
const shapeNames: Record<Shape, string> = { round: 'Round', square: 'Square', heart: 'Heart' };
const flavorNames: Record<Flavor, string> = {
  vanilla: 'Vanilla', chocolate: 'Chocolate', strawberry: 'Strawberry', matcha: 'Matcha', redVelvet: 'Red velvet', funfetti: 'Funfetti',
};
const frostingNames: Record<FrostingStyle, string> = { smooth: 'Smooth', rosettes: 'Rosettes', ruffles: 'Ruffles', naked: 'Naked' };
const dripNames: Record<DripType, string> = { none: 'None', chocolate: 'Chocolate', caramel: 'Caramel', strawberry: 'Strawberry' };
const tierNames = [['Cake'], ['Bottom', 'Top'], ['Bottom', 'Middle', 'Top']];

/** The value shared by the tiers being edited, or null when they differ. */
function useShared<K extends keyof Tier>(field: K): Tier[K] | null {
  return useGame((s) => {
    const tiers = s.tierPick === 'all' ? s.cake.tiers : [s.cake.tiers[s.tierPick]!];
    return tiers.every((t) => t[field] === tiers[0]![field]) ? tiers[0]![field] : null;
  });
}

/** The tier the icons should be drawn from. */
const useSampleTier = (): Tier => useGame((s) => s.cake.tiers[s.tierPick === 'all' ? 0 : s.tierPick]!);

function TierPicker() {
  const { cake, tierPick, pickTier } = useGame();
  if (cake.tiers.length < 2) return null;
  const options = [['all', 'All tiers'], ...tierNames[cake.tiers.length - 1]!.map((n, i) => [i, n])] as [number | 'all', string][];
  return (
    <div role="radiogroup" aria-label="Which tier" className="mx-auto flex w-fit gap-1 rounded-full bg-white/60 p-1">
      {options.map(([value, name]) => (
        <button
          key={value} type="button" role="radio" aria-checked={tierPick === value} onClick={() => pickTier(value)}
          className={`relative rounded-full px-3 py-1 text-sm font-bold ${tierPick === value ? '' : 'text-cocoa-soft'}`}
        >
          {tierPick === value && <motion.span layoutId="tier-pill" className="absolute inset-0 rounded-full bg-mint" transition={{ type: 'spring', stiffness: 480, damping: 32 }} />}
          <span className="relative">{name}</span>
        </button>
      ))}
    </div>
  );
}

/** For anyone who doesn't know where to start: a whole cake they can then change. */
function SurpriseMe() {
  const surprise = useGame((s) => s.surprise);
  // Asks first when it would replace toppings somebody placed by hand.
  const precious = useGame((s) => s.cake.toppings.some((t) => !t.id.startsWith('surprise-')));
  const surprised = useGame((s) => s.cake.toppings.some((t) => t.id.startsWith('surprise-')));
  const [asking, setAsking] = useState(false);
  const go = () => {
    setAsking(false);
    surprise();
    sound.start();
  };
  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-cocoa-soft">
      {asking && precious ? (
        <>
          <span>This swaps out the cake you have. Flags stay.</span>
          <Chip on onClick={go}>Swap it</Chip>
          <Chip onClick={() => setAsking(false)}>Keep mine</Chip>
        </>
      ) : (
        <>
          <span>{surprised ? 'Not quite it? Roll again, or make it yours.' : 'Not sure where to start?'}</span>
          <Chip onClick={() => (precious ? setAsking(true) : go())}>🎲 Surprise me</Chip>
        </>
      )}
    </div>
  );
}

function PlateStep() {
  const plate = useGame((s) => s.cake.plate);
  const dispatch = useGame((s) => s.dispatch);
  return (
    <>
    <Options label="Cake stand" columns="grid-cols-4 short:grid-cols-2">
      {PLATES.map((p) => (
        <OptionCard key={p} label={plateNames[p]} selected={plate === p} onSelect={() => dispatch({ type: 'plate', plate: p })}>
          <PlateIcon type={p} />
        </OptionCard>
      ))}
    </Options>
    <SurpriseMe />
    </>
  );
}

const shapePaths: Record<Shape, string> = {
  round: 'M28 5a21 21 0 1 0 0.01 0z',
  square: 'M16 6h24a9 9 0 0 1 9 9v22a9 9 0 0 1-9 9H16a9 9 0 0 1-9-9V15a9 9 0 0 1 9-9z',
  heart: 'M28 47C10 35 5 27 5 18.5 5 11 10.5 6 17 6c5 0 9 2.5 11 7 2-4.5 6-7 11-7 6.5 0 12 5 12 12.5C51 27 46 35 28 47z',
};

function ShapeStep() {
  const shape = useGame((s) => s.cake.shape);
  const dispatch = useGame((s) => s.dispatch);
  return (
    <Options label="Cake shape" columns="mx-auto max-w-md grid-cols-3">
      {SHAPES.map((s) => (
        <OptionCard key={s} label={shapeNames[s]} selected={shape === s} onSelect={() => dispatch({ type: 'shape', shape: s })}>
          <svg viewBox="0 0 56 52" className="h-12" aria-hidden>
            <path d={shapePaths[s]} fill={frostingColors.strawberry} stroke="#f78fb0" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </OptionCard>
      ))}
    </Options>
  );
}

function TiersStep() {
  const tiers = useGame((s) => s.cake.tiers);
  const { dispatch, setTier } = useGame();
  const flavor = useShared('flavor');
  const setCount = (n: number) => {
    for (let i = tiers.length; i < n; i++) dispatch({ type: 'tier:add', tier: { ...tiers[tiers.length - 1]! } });
    for (let i = tiers.length; i > n; i--) dispatch({ type: 'tier:remove' });
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <div role="radiogroup" aria-label="Number of tiers" className="flex items-center gap-1.5">
          <span className="mr-1 font-bold">Tiers</span>
          {Array.from({ length: MAX_TIERS }, (_, i) => i + 1).map((n) => (
            <button
              key={n} type="button" role="radio" aria-checked={tiers.length === n} onClick={() => setCount(n)}
              className={`size-10 rounded-full font-display text-lg font-semibold transition-colors ${tiers.length === n ? 'bg-strawberry' : 'bg-white/80'}`}
            >{n}</button>
          ))}
        </div>
        <TierPicker />
      </div>
      <Options label="Sponge flavor" columns="grid-cols-3 sm:grid-cols-6 short:grid-cols-3">
        {FLAVORS.map((f) => (
          <OptionCard key={f} label={flavorNames[f]} selected={flavor === f} onSelect={() => setTier({ flavor: f })}>
            <TierIcon flavor={f} frosting="naked" frostingColor="snow" drip="none" />
          </OptionCard>
        ))}
      </Options>
    </div>
  );
}

function FrostingStep() {
  const setTier = useGame((s) => s.setTier);
  const sample = useSampleTier();
  const style = useShared('frosting');
  const color = useShared('frostingColor');
  return (
    <div className="flex flex-col gap-3">
      <TierPicker />
      <Options label="Frosting style" columns="grid-cols-4">
        {FROSTINGS.map((f) => (
          <OptionCard key={f} label={frostingNames[f]} selected={style === f} onSelect={() => setTier({ frosting: f })}>
            <TierIcon {...sample} frosting={f} drip="none" />
          </OptionCard>
        ))}
      </Options>
      <div role="radiogroup" aria-label="Frosting color" className={`flex justify-center gap-2 transition-opacity ${style === 'naked' ? 'pointer-events-none opacity-35' : ''}`}>
        {(Object.keys(frostingColors) as FrostingColor[]).map((c) => (
          <motion.button
            key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} title={c} disabled={style === 'naked'}
            onClick={() => setTier({ frostingColor: c })} whileHover={{ scale: 1.12 }} whileTap={{ scaleY: 0.8 }}
            className={`size-9 rounded-full border-[3px] shadow-[inset_0_-4px_0_rgb(92_58_46/0.1)] ${color === c ? 'border-cocoa' : 'border-white'}`}
            style={{ background: frostingColors[c] }}
          />
        ))}
      </div>
    </div>
  );
}

function DripStep() {
  const setTier = useGame((s) => s.setTier);
  const sample = useSampleTier();
  const drip = useShared('drip');
  return (
    <div className="flex flex-col gap-3">
      <TierPicker />
      <Options label="Drip" columns="grid-cols-4">
        {DRIPS.map((d) => (
          <OptionCard key={d} label={dripNames[d]} selected={drip === d} onSelect={() => setTier({ drip: d })}>
            <TierIcon {...sample} drip={d} />
          </OptionCard>
        ))}
      </Options>
    </div>
  );
}

function ToppingTile({ type, thumb, disabled }: { type: ToppingType; thumb: string | undefined; disabled: boolean }) {
  const active = useGame((s) => s.tool === type);
  const setTool = useGame((s) => s.setTool);
  const [wasActive, setWasActive] = useState(false);
  return (
    <motion.button
      type="button" aria-pressed={active} disabled={disabled}
      onPointerDown={(e) => {
        // Let the canvas see the pointer, so this can also be dragged onto the cake.
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        setWasActive(active);
        setTool(type, true);
      }}
      onClick={(e) => {
        // Keyboard presses arrive without a pointer.
        if (e.detail === 0) setTool(active ? null : type);
        else if (wasActive) setTool(null);
      }}
      whileHover={{ y: -3 }} whileTap={{ scale: 0.94 }}
      className={`flex touch-none flex-col items-center rounded-2xl border-[3px] px-1 pt-1 pb-1.5 text-xs leading-tight font-bold transition-colors select-none disabled:opacity-40 ${active ? 'border-strawberry bg-blush' : 'border-transparent bg-white/70'}`}
    >
      {thumb ? <img src={thumb} alt="" draggable={false} className="size-12 sm:size-14" /> : <span className="size-12 sm:size-14" />}
      {toppingDefs[type].label}
    </motion.button>
  );
}

function ToppingsStep() {
  const count = useGame((s) => s.cake.toppings.length);
  const tool = useGame((s) => s.tool);
  const [thumbs, setThumbs] = useState<Partial<Record<ToppingType, string>>>({});
  useEffect(() => setThumbs(toppingThumbs()), []);
  const full = count >= MAX_TOPPINGS;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9 short:grid-cols-5">
        {TOPPINGS.map((t) => <ToppingTile key={t} type={t} thumb={thumbs[t]} disabled={full} />)}
      </div>
      <p className="text-center text-sm font-bold text-cocoa-soft" aria-live="polite">
        {full
          ? `That's all ${MAX_TOPPINGS} toppings. Remove one to add another.`
          : tool
            ? `${press} the cake to add it. ${press} the topping again to put it away.`
            : count
              ? `Drag a topping on the cake to move it, or ${press.toLowerCase()} it to turn or remove it.`
              : `Pick a topping, then ${press.toLowerCase()} the cake${touch ? '.' : ', or drag it straight on.'}`}
        {count > 0 && !full && <span className="ml-2 whitespace-nowrap tabular-nums">{count} of {MAX_TOPPINGS}</span>}
      </p>
    </div>
  );
}

export const stepPanels: Record<Exclude<Step, 'flags'>, { title: string; Panel: () => React.JSX.Element }> = {
  plate: { title: "What's your cake sitting on?", Panel: PlateStep },
  shape: { title: 'Pick a shape', Panel: ShapeStep },
  tiers: { title: 'Stack it up and choose the sponge', Panel: TiersStep },
  frosting: { title: 'Frost it', Panel: FrostingStep },
  drip: { title: 'Add a drip', Panel: DripStep },
  toppings: { title: 'Pile on the toppings', Panel: ToppingsStep },
};
