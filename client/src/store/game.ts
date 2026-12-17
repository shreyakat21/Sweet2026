import { create } from 'zustand';
import {
  applyCakeAction, clampAnchor, MAX_TOPPINGS, newCake, recordEdit, undoLast,
  type Anchor, type Cake, type CakeAction, type CakeEdit, type Player, type Tier, type ToppingType,
} from '@sweet/shared';

export type Screen = 'landing' | 'build' | 'gallery';

export const STEPS = ['plate', 'shape', 'tiers', 'frosting', 'drip', 'toppings'] as const;
export type Step = (typeof STEPS)[number];

/** Look of the next topping, fixed ahead of time so the preview matches what lands. */
interface Draft {
  seed: number;
  rotation: number;
}

interface GameState {
  screen: Screen;
  me: Player;
  players: Player[];
  cake: Cake;
  history: CakeEdit[];
  step: Step;
  /** Furthest step visited, so the cake stays hidden until there is one. */
  reached: number;
  /** Which tier the tier, frosting, and drip steps change. */
  tierPick: number | 'all';
  tool: ToppingType | null;
  /** True while a topping is being dragged out of the tray. */
  toolDrag: boolean;
  draft: Draft;
  ghost: Anchor | null;
  selected: string | null;
  hovered: string | null;
  moving: { id: string; anchor: Anchor } | null;
  beat: number;

  goTo: (screen: Screen) => void;
  startBaking: () => void;
  setStep: (step: Step) => void;
  pickTier: (tier: number | 'all') => void;
  dispatch: (action: CakeAction) => void;
  setTier: (patch: Partial<Tier>) => void;
  undo: () => void;
  setTool: (tool: ToppingType | null, drag?: boolean) => void;
  endToolDrag: () => void;
  setGhost: (ghost: Anchor | null) => void;
  place: (anchor: Anchor, rotation: number) => void;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  startMove: (id: string) => void;
  moveTo: (anchor: Anchor) => void;
  endMove: () => void;
  wobble: () => void;
}

const newDraft = (): Draft => ({ seed: Math.floor(Math.random() * 1e6), rotation: Math.random() * Math.PI * 2 });
const solo: Player = { id: 'solo', name: 'You', color: 'pink', ready: true, connected: true };
const LANDING_MS = 430;

export const useGame = create<GameState>((set, get) => ({
  screen: 'landing',
  me: solo,
  players: [solo],
  cake: newCake(1),
  history: [],
  step: 'plate',
  reached: 0,
  tierPick: 'all',
  tool: null,
  toolDrag: false,
  draft: newDraft(),
  ghost: null,
  selected: null,
  hovered: null,
  moving: null,
  beat: 0,

  goTo: (screen) => set({ screen }),
  startBaking: () => {
    // Coming back from the landing page picks up the cake in progress.
    if (!get().history.length) set({ cake: newCake(Math.floor(Math.random() * 1e6)), step: 'plate', reached: 0 });
    set({ screen: 'build' });
  },
  setStep: (step) => set((s) => ({
    step, reached: Math.max(s.reached, STEPS.indexOf(step)), tool: null, ghost: null, selected: null, hovered: null, moving: null,
  })),
  pickTier: (tierPick) => set({ tierPick }),

  dispatch: (action) => {
    const { cake, history, me, tierPick } = get();
    const next = applyCakeAction(cake, action);
    if (next === cake) return;
    set({
      cake: next,
      history: [...history, recordEdit(me.id, cake, next)].slice(-400),
      tierPick: typeof tierPick === 'number' && tierPick >= next.tiers.length ? 'all' : tierPick,
    });
    const falls = action.type === 'tier:add' || action.type === 'topping:add';
    if (falls) setTimeout(get().wobble, LANDING_MS);
    else get().wobble();
  },
  setTier: (patch) => {
    const { cake, tierPick, dispatch } = get();
    dispatch({ type: 'tier:set', tiers: tierPick === 'all' ? cake.tiers.map((_, i) => i) : [tierPick], patch });
  },
  undo: () => {
    const { cake, history, me, tierPick, selected } = get();
    const result = undoLast(cake, history, me.id);
    set({
      ...result,
      tierPick: typeof tierPick === 'number' && tierPick >= result.cake.tiers.length ? 'all' : tierPick,
      selected: result.cake.toppings.some((t) => t.id === selected) ? selected : null,
      hovered: null,
    });
    if (result.cake !== cake) get().wobble();
  },

  setTool: (tool, toolDrag = false) => set({ tool, toolDrag, ghost: null, selected: null, hovered: null, draft: newDraft() }),
  endToolDrag: () => set({ toolDrag: false, ghost: null }),
  setGhost: (ghost) => set({ ghost }),
  place: (anchor, rotation) => {
    const { tool, draft, me, cake, dispatch } = get();
    if (!tool || cake.toppings.length >= MAX_TOPPINGS) return;
    dispatch({
      type: 'topping:add',
      topping: { id: crypto.randomUUID(), type: tool, anchor, rotation, seed: draft.seed, addedBy: me.id },
    });
    set({ draft: newDraft() });
  },

  select: (selected) => set({ selected }),
  hover: (hovered) => set({ hovered }),
  startMove: (id) => {
    const topping = get().cake.toppings.find((t) => t.id === id);
    if (topping) set({ selected: id, hovered: null, moving: { id, anchor: topping.anchor } });
  },
  moveTo: (anchor) => {
    const { moving, cake } = get();
    if (moving) set({ moving: { ...moving, anchor: clampAnchor(cake.tiers.length, anchor) } });
  },
  endMove: () => {
    const { moving, cake, dispatch } = get();
    if (!moving) return;
    set({ moving: null });
    const before = cake.toppings.find((t) => t.id === moving.id)?.anchor;
    if (before && before !== moving.anchor) dispatch({ type: 'topping:update', id: moving.id, anchor: moving.anchor });
  },
  wobble: () => set((s) => ({ beat: s.beat + 1 })),
}));

/** Who to credit for something on the cake. */
export function useOwner(id: string | undefined): Player | undefined {
  return useGame((s) => s.players.find((p) => p.id === id));
}
