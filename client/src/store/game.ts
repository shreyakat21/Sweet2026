import { create } from 'zustand';
import {
  applyCakeAction, applyFlagAction, candleOut, clampAnchor, cleanName, MAX_FLAGS, MAX_NAME, MAX_TOPPINGS, newCake, openSpot, recordEdit, settleFlags, undoLast,
  type Anchor, type Bake, type Cake, type CakeAction, type CandleStyle, type Edit, type Flag, type FlagAction, type Phase, type Player, type SavedCake, type Tier, type ToppingType,
} from '@sweet/shared';

export type Screen = 'landing' | 'build' | 'gallery';

export const STEPS = ['plate', 'shape', 'tiers', 'frosting', 'drip', 'toppings', 'flags'] as const;
export type Step = (typeof STEPS)[number];

/** Look of the next topping, fixed ahead of time so the preview matches what lands. */
interface Draft {
  seed: number;
  rotation: number;
}

type Kept = Pick<GameState, 'cake' | 'flags' | 'candle' | 'players'>;

interface GameState {
  screen: Screen;
  me: Player;
  players: Player[];
  cake: Cake;
  flags: Flag[];
  history: Edit[];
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
  /** The writing card: closed, a new flag, or an existing flag being reworded. */
  card: { id: string | null } | null;
  /** A written flag waiting to be planted. */
  holding: { id: string; text: string } | null;
  /** Flag the camera is looking at. */
  focus: string | null;
  /** Players who have said the cake is finished. */
  done: string[];
  /** Baking, then the candle, then the party once it's out. */
  phase: Extract<Phase, 'build' | 'wish' | 'celebrate'>;
  candle: CandleStyle;
  /** Both players have to blow within a couple of seconds of each other. */
  together: boolean;
  /** When each player last blew, by player id. */
  blows: Record<string, number>;
  /** Names this cake in the gallery, so saving twice updates one entry. */
  bakeId: string;
  /** What the last save held, to tell whether anything changed since. */
  kept: Kept | null;
  /** Saved cake open in the gallery's viewer. */
  viewing: SavedCake | null;

  goTo: (screen: Screen) => void;
  startBaking: () => void;
  bakeAnother: () => void;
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
  flagAction: (action: FlagAction) => void;
  openCard: (id?: string | null) => void;
  closeCard: () => void;
  submitCard: (text: string) => void;
  plant: (anchor: Anchor) => void;
  putDown: () => void;
  lookAt: (id: string | null) => void;
  setDone: (done: boolean) => void;
  setCandle: (candle: CandleStyle) => void;
  setTogether: (together: boolean) => void;
  blowCandle: () => void;
  relight: () => void;
  setName: (name: string) => void;
  keep: () => void;
  view: (cake: SavedCake | null) => void;
}

const newDraft = (): Draft => ({ seed: Math.floor(Math.random() * 1e6), rotation: Math.random() * Math.PI * 2 });
const NAME = 'sweet2026-name';
const myName = (() => { try { return cleanName(localStorage.getItem(NAME) ?? ''); } catch { return ''; } })();
/** The name stays empty until they sign the cake. */
const solo: Player = { id: 'solo', name: myName, color: 'pink', ready: true, connected: true };
const LANDING_MS = 430;

const freshBake = () => ({
  cake: newCake(Math.floor(Math.random() * 1e6)), flags: [], history: [], step: 'plate' as const, reached: 0, tierPick: 'all' as const,
  tool: null, ghost: null, selected: null, hovered: null, moving: null, card: null, holding: null, focus: null,
  done: [], phase: 'build' as const, blows: {}, bakeId: crypto.randomUUID(), kept: null,
});

export const useGame = create<GameState>((set, get) => ({
  screen: 'landing',
  me: solo,
  players: [solo],
  cake: newCake(1),
  flags: [],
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
  card: null,
  holding: null,
  focus: null,
  done: [],
  phase: 'build',
  candle: 'numbers',
  together: false,
  blows: {},
  bakeId: crypto.randomUUID(),
  kept: null,
  viewing: null,

  goTo: (screen) => set({ screen, viewing: null }),
  startBaking: () => {
    // Coming back from the landing page picks up the cake in progress.
    set({ ...(!get().history.length && freshBake()), screen: 'build' });
  },
  bakeAnother: () => set({ ...freshBake(), screen: 'build' }),
  setStep: (step) => set((s) => ({
    step, reached: Math.max(s.reached, STEPS.indexOf(step)), tool: null, ghost: null, selected: null, hovered: null, moving: null,
    card: null, holding: null, focus: null, done: [], phase: 'build',
  })),
  pickTier: (tierPick) => set({ tierPick }),

  dispatch: (action) => {
    const { cake, flags, history, me, tierPick } = get();
    const next = applyCakeAction(cake, action);
    if (next === cake) return;
    const after: Bake = { cake: next, flags: settleFlags(next, flags) };
    set({
      ...after,
      history: [...history, recordEdit(me.id, { cake, flags }, after)].slice(-400),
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
    const { cake, flags, history, me, tierPick, selected, focus } = get();
    const result = undoLast({ cake, flags }, history, me.id);
    const exists = (id: string | null) => [...result.cake.toppings, ...result.flags].some((x) => x.id === id);
    set({
      ...result,
      tierPick: typeof tierPick === 'number' && tierPick >= result.cake.tiers.length ? 'all' : tierPick,
      selected: exists(selected) ? selected : null,
      focus: exists(focus) ? focus : null,
      done: [],
      phase: 'build',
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
    const { cake, flags } = get();
    const item = [...cake.toppings, ...flags].find((t) => t.id === id);
    if (item) set({ selected: id, hovered: null, moving: { id, anchor: item.anchor } });
  },
  moveTo: (anchor) => {
    const { moving, cake, flags } = get();
    if (!moving) return;
    const others = flags.filter((f) => f.id !== moving.id).map((f) => f.anchor);
    const isFlag = others.length < flags.length;
    set({ moving: { ...moving, anchor: isFlag ? openSpot(cake, others, anchor) : clampAnchor(cake.tiers.length, anchor) } });
  },
  endMove: () => {
    const { moving, cake, flags, dispatch, flagAction } = get();
    if (!moving) return;
    set({ moving: null });
    const { id, anchor } = moving;
    const topping = cake.toppings.find((t) => t.id === id);
    const flag = flags.find((f) => f.id === id);
    if (topping && topping.anchor !== anchor) dispatch({ type: 'topping:update', id, anchor });
    if (flag && flag.anchor !== anchor) flagAction({ type: 'flag:move', id, anchor });
  },
  wobble: () => set((s) => ({ beat: s.beat + 1 })),

  flagAction: (action) => {
    const { cake, flags, history, me } = get();
    const next = applyFlagAction(cake, flags, action, me.id);
    if (next === flags) return;
    set({ flags: next, done: [], history: [...history, recordEdit(me.id, { cake, flags }, { cake, flags: next })].slice(-400) });
    if (action.type === 'flag:add') setTimeout(get().wobble, 200);
  },
  openCard: (id = null) => {
    if (id === null && get().flags.length >= MAX_FLAGS) return;
    set({ card: { id }, holding: null, ghost: null, hovered: null, selected: id, focus: id });
  },
  closeCard: () => set({ card: null }),
  submitCard: (text) => {
    const { card, flagAction } = get();
    if (!card) return;
    set({ card: null });
    if (card.id) flagAction({ type: 'flag:edit', id: card.id, text });
    else set({ holding: { id: crypto.randomUUID(), text }, selected: null, focus: null });
  },
  plant: (anchor) => {
    const { holding, me, flagAction } = get();
    if (!holding) return;
    set({ holding: null, ghost: null });
    flagAction({ type: 'flag:add', flag: { ...holding, playerId: me.id, color: me.color, anchor } });
  },
  putDown: () => set({ holding: null, ghost: null }),
  lookAt: (focus) => set({ focus, selected: focus }),
  setDone: (finished) => set((s) => {
    const done = finished ? [...new Set([...s.done, s.me.id])] : s.done.filter((id) => id !== s.me.id);
    return {
      done, phase: allDone({ players: s.players, done }) ? 'wish' : 'build', blows: {},
      selected: null, hovered: null, focus: null, holding: null, ghost: null, card: null,
    };
  }),
  setCandle: (candle) => set({ candle }),
  setTogether: (together) => set({ together, blows: {} }),
  blowCandle: () => {
    const { phase, me, players, together } = get();
    if (phase !== 'wish') return;
    const now = Date.now();
    const blows = { ...get().blows, [me.id]: now };
    const here = players.filter((p) => p.connected).map((p) => p.id);
    set({ blows, ...(candleOut(blows, here, together, now) && { phase: 'celebrate' as const }) });
  },
  relight: () => set({ phase: 'wish', blows: {} }),
  setName: (typed) => set((s) => {
    const name = [...typed].slice(0, MAX_NAME).join('');
    try { localStorage.setItem(NAME, cleanName(name)); } catch { /* private window */ }
    const me = { ...s.me, name };
    return { me, players: s.players.map((p) => (p.id === me.id ? me : p)) };
  }),
  keep: () => set(({ cake, flags, candle, players }) => ({ kept: { cake, flags, candle, players } })),
  view: (viewing) => set({ viewing }),
}));

/** True while the saved copy matches what's on the table. */
export const useKept = (): boolean => useGame(({ kept, cake, flags, candle, players }) =>
  !!kept && kept.cake === cake && kept.flags === flags && kept.candle === candle && kept.players === players);

/** Who to credit for something on the cake. */
export function useOwner(id: string | undefined): Player | undefined {
  return useGame((s) => s.players.find((p) => p.id === id));
}

/** True once every connected player has said the cake is finished. */
export const allDone = (s: Pick<GameState, 'players' | 'done'>): boolean =>
  s.players.filter((p) => p.connected).every((p) => s.done.includes(p.id));
