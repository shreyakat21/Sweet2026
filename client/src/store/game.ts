import { create } from 'zustand';
import {
  applyAction, candleOut, clampAnchor, cleanName, MAX_FLAGS, MAX_NAME, MAX_TOPPINGS, newCake, openSpot, recordEdit, STEPS, undoLast,
  type Anchor, type Bake, type BakeChange, type Baker, type Cake, type CakeAction, type CandleStyle, type Edit, type Flag, type FlagAction, type Phase,
  type PhaseMove, type Player, type RoomInfo, type SavedCake, type Step, type Tier, type ToppingType,
} from '@sweet/shared';
import { readDraft, writeDraft } from '../lib/draft';
import { newId } from '../lib/id';

export type Screen = 'landing' | 'lobby' | 'build' | 'gallery';
export { STEPS, type Step };

/** How changes reach the server while sharing a kitchen. Null when baking solo. */
export interface Wire {
  /** The cake with the change made, or null when it does nothing. */
  change: (action: CakeAction | FlagAction) => Bake | null;
  undo: () => void;
  move: (to: PhaseMove) => void;
  step: (step: number) => void;
  candle: (candle: CandleStyle) => void;
  together: (together: boolean) => void;
  blow: () => void;
}
let wire: Wire | null = null;
/** The step I just asked for. Until the server agrees, older news about the step is ignored. */
let asked: { step: number; until: number } | null = null;
export const setWire = (next: Wire | null): void => { wire = next; };

/** Look of the next topping, fixed ahead of time so the preview matches what lands. */
interface Draft {
  seed: number;
  rotation: number;
}

type Kept = Pick<GameState, 'cake' | 'flags' | 'candle'> & { names: string };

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
  /** The shared kitchen, or null when baking solo. */
  room: RoomInfo | null;
  /** How many of my changes the server could take back. */
  undos: number;

  goTo: (screen: Screen) => void;
  startBaking: () => void;
  bakeAnother: () => void;
  /** Take back a vote for another cake. */
  notAgain: () => void;
  setStep: (step: Step) => void;
  pickTier: (tier: number | 'all') => void;
  dispatch: (action: CakeAction) => void;
  setTier: (patch: Partial<Tier>) => void;
  /** Swap in a random ready-made cake. Undo brings the old one back. */
  surprise: () => void;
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

  // Called by the connection, never by buttons.
  enterRoom: (you: string, room: RoomInfo, undos: Record<string, number>, first: boolean) => void;
  hearRoom: (room: RoomInfo) => void;
  hearChange: (change: BakeChange) => void;
  showBake: (bake: Bake) => void;
  leaveRoom: (keepCake: boolean) => void;
}

const newDraft = (): Draft => ({ seed: Math.floor(Math.random() * 1e6), rotation: Math.random() * Math.PI * 2 });
const NAME = 'sweet2026-name';
const myName = (() => { try { return cleanName(localStorage.getItem(NAME) ?? ''); } catch { return ''; } })();
/** The name stays empty until they sign the cake. */
const solo: Player = { id: 'solo', name: myName, color: 'pink', ready: true, connected: true };
/** How long toppings and tiers take to fall, and flags to poke in. */
export const LANDING_MS = 430;
export const PLANTING_MS = 200;

/** Nothing picked up, picked out, or half written. */
const emptyHands = {
  tool: null, toolDrag: false, ghost: null, selected: null, hovered: null, moving: null, card: null, holding: null, focus: null,
} satisfies Partial<GameState>;

const freshBake = () => ({
  ...emptyHands, cake: newCake(Math.floor(Math.random() * 1e6)), flags: [], history: [], step: 'plate' as const, reached: 0, tierPick: 'all' as const,
  done: [], phase: 'build' as const, blows: {}, bakeId: newId(), kept: null,
});

/** A solo cake that was on the table before the page reloaded. */
const draft = readDraft();

/** A solo cake set aside while its baker visits a shared kitchen. */
let aside: Pick<GameState, 'cake' | 'flags' | 'history' | 'step' | 'reached' | 'phase' | 'done' | 'bakeId' | 'kept' | 'candle'> | null = null;

/** The solo player back in their spot, with any buddy who has since left still in the credits. */
function seats(bakers: Baker[]): Pick<GameState, 'me' | 'players'> {
  const was = bakers.find((b) => b.id === solo.id);
  const me = { ...solo, color: was?.color ?? solo.color };
  return { me, players: bakers.length ? bakers.map((b) => (b.id === solo.id ? me : { ...b, ready: true, connected: false })) : [me] };
}

const pickIn = (tierPick: number | 'all', cake: Cake): number | 'all' =>
  (typeof tierPick === 'number' && tierPick >= cake.tiers.length ? 'all' : tierPick);
const names = (players: Player[]): string => players.map((p) => p.name).join('&');

export const useGame = create<GameState>((set, get) => {
  /** Make a change here, and through the server when sharing. False when it does nothing. */
  const commit = (action: CakeAction | FlagAction): boolean => {
    const { cake, flags, history, me } = get();
    const before: Bake = { cake, flags };
    const after = wire ? wire.change(action) : applyAction(before, action, me.id);
    if (!after || after === before) return false;
    set({ cake: after.cake, flags: after.flags, ...(!wire && { history: [...history, recordEdit(me.id, before, after)].slice(-400) }) });
    return true;
  };

  return {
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
  bakeId: newId(),
  kept: null,
  ...(draft && {
    cake: draft.cake, flags: draft.flags, candle: draft.candle, bakeId: draft.id, step: STEPS[draft.step]!, reached: draft.reached,
    ...seats(draft.bakers),
  }),
  viewing: null,
  room: null,
  undos: 0,

  goTo: (screen) => set({ screen, viewing: null }),
  startBaking: () => {
    // Coming back from the landing page picks up the cake in progress.
    set((s) => ({ ...(!s.room && !s.history.length && !s.reached && { ...freshBake(), players: [s.me] }), screen: 'build', viewing: null }));
  },
  bakeAnother: () => {
    if (wire) wire.move('again');
    else set((s) => ({ ...freshBake(), players: [s.me], screen: 'build' }));
  },
  notAgain: () => wire?.move('not-again'),
  setStep: (step) => {
    const { me, done } = get();
    const at = STEPS.indexOf(step);
    if (wire && done.includes(me.id)) wire.move('not-done');
    if (wire) {
      asked = { step: at, until: Date.now() + 3000 };
      wire.step(at);
    }
    set((s) => ({ ...emptyHands, step, reached: Math.max(s.reached, at), ...(!wire && { done: [], phase: 'build' as const }) }));
  },
  pickTier: (tierPick) => set({ tierPick }),

  dispatch: (action) => {
    if (!commit(action)) return;
    set((s) => ({ tierPick: pickIn(s.tierPick, s.cake) }));
    const falls = action.type === 'tier:add' || action.type === 'topping:add' || action.type === 'surprise';
    if (falls) setTimeout(get().wobble, LANDING_MS);
    else get().wobble();
  },
  setTier: (patch) => {
    const { cake, tierPick, dispatch } = get();
    dispatch({ type: 'tier:set', tiers: tierPick === 'all' ? cake.tiers.map((_, i) => i) : [tierPick], patch });
  },
  surprise: () => {
    const { dispatch, me } = get();
    set((s) => ({ ...emptyHands, tierPick: 'all', reached: Math.max(s.reached, STEPS.indexOf('toppings')) }));
    dispatch({ type: 'surprise', seed: Math.floor(Math.random() * 2 ** 31), by: me.id });
  },
  undo: () => {
    if (wire) return wire.undo();
    const { cake, flags, history, me, tierPick, selected, focus } = get();
    const result = undoLast({ cake, flags }, history, me.id);
    const exists = (id: string | null) => [...result.cake.toppings, ...result.flags].some((x) => x.id === id);
    set({
      ...result,
      tierPick: pickIn(tierPick, result.cake),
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
      topping: { id: newId(), type: tool, anchor, rotation, seed: draft.seed, addedBy: me.id },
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
    if (!commit(action)) return;
    if (!wire) set({ done: [] });
    if (action.type === 'flag:add') setTimeout(get().wobble, PLANTING_MS);
  },
  openCard: (id = null) => {
    if (id === null && get().flags.length >= MAX_FLAGS) return;
    set({ card: { id }, holding: null, ghost: null, hovered: null, selected: id, focus: id });
  },
  closeCard: () => set({ card: null }),
  submitCard: (text) => {
    const { card, flagAction } = get();
    if (!card) return;
    // In one go, so there's never a moment with empty hands in between.
    if (!card.id) return set({ card: null, holding: { id: newId(), text }, selected: null, focus: null });
    set({ card: null });
    flagAction({ type: 'flag:edit', id: card.id, text });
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
    if (wire) {
      wire.move(finished ? 'done' : s.phase === 'build' ? 'not-done' : 'back');
      return emptyHands;
    }
    const done = finished ? [...new Set([...s.done, s.me.id])] : s.done.filter((id) => id !== s.me.id);
    return {
      done, phase: allDone({ players: s.players, done }) ? 'wish' : 'build', blows: {},
      ...emptyHands,
    };
  }),
  setCandle: (candle) => {
    wire?.candle(candle);
    set({ candle });
  },
  setTogether: (together) => {
    wire?.together(together);
    set({ together, blows: {} });
  },
  blowCandle: () => {
    const { phase, me, players, together } = get();
    if (phase !== 'wish') return;
    if (wire) return wire.blow();
    const now = Date.now();
    const blows = { ...get().blows, [me.id]: now };
    const here = players.filter((p) => p.connected).map((p) => p.id);
    set({ blows, ...(candleOut(blows, here, together, now) && { phase: 'celebrate' as const }) });
  },
  relight: () => {
    if (wire) wire.move('relight');
    else set({ phase: 'wish', blows: {} });
  },
  setName: (typed) => set((s) => {
    const name = [...typed].slice(0, MAX_NAME).join('');
    try { localStorage.setItem(NAME, cleanName(name)); } catch { /* private window */ }
    const me = { ...s.me, name };
    return { me, players: s.players.map((p) => (p.id === me.id ? me : p)) };
  }),
  keep: () => set(({ cake, flags, candle, players }) => ({ kept: { cake, flags, candle, names: names(players) } })),
  view: (viewing) => set({ viewing }),

  enterRoom: (you, room, undos, first) => {
    const s = get();
    asked = null;
    if (first && !s.room && s.reached) {
      const { cake, flags, history, step, reached, phase, done, bakeId, kept, candle } = s;
      aside = { cake, flags, history, step, reached, phase, done, bakeId, kept, candle };
    }
    const seat = room.players.find((p) => p.id === you)!;
    set({
      ...(first && { ...freshBake(), step: STEPS[seat.step]!, screen: room.phase === 'lobby' ? 'lobby' as const : 'build' as const, viewing: null }),
      ...(!first && s.bakeId !== room.bakeId && { ...emptyHands, reached: 0, kept: null }),
      me: seat, room: null, undos: undos[you] ?? 0,
    });
    get().hearRoom(room);
  },
  hearRoom: (room) => set((s) => {
    const me = room.players.find((p) => p.id === s.me.id);
    if (!me) return {};
    const at = room.step ?? null;
    if (asked && (asked.step === at || Date.now() > asked.until)) asked = null;
    const phase = room.phase === 'lobby' ? 'build' : room.phase;
    const started = s.room?.phase === 'lobby' && room.phase !== 'lobby';
    // Keep the same list while nobody changed, so the cake doesn't redraw for nothing.
    const players = JSON.stringify(room.players) === JSON.stringify(s.players) ? s.players : room.players;
    const newCakeNow = s.room && s.room.bakeId !== room.bakeId;
    return {
      ...(newCakeNow && { ...emptyHands, step: 'plate' as const, reached: 0, kept: null, undos: 0 }),
      ...(phase !== s.phase && emptyHands),
      ...(started && s.screen === 'lobby' && { screen: 'build' as const }),
      room, players, me: players === s.players ? s.me : me, phase, done: room.done, candle: room.candle, together: room.together,
      blows: room.blows, bakeId: room.bakeId, reached: Math.max(newCakeNow ? 0 : s.reached, room.reached),
    };
  }),
  hearChange: ({ by, kind, undos }) => {
    const { me, wobble } = get();
    set((s) => ({
      undos: undos[me.id] ?? 0, tierPick: pickIn(s.tierPick, s.cake),
      ...(kind === 'surprise' && { reached: Math.max(s.reached, STEPS.indexOf('toppings')) }),
    }));
    // My own changes already wobbled when I made them.
    if (by === me.id && kind !== 'undo') return;
    if (kind === 'tier:add' || kind === 'topping:add' || kind === 'surprise') setTimeout(wobble, LANDING_MS);
    else if (kind === 'flag:add') setTimeout(wobble, PLANTING_MS);
    else if (!kind.startsWith('flag:')) wobble();
  },
  showBake: ({ cake, flags }) => set((s) => (s.cake === cake && s.flags === flags ? s : { cake, flags })),
  leaveRoom: (keepCake) => set((s) => {
    const room = s.room;
    const me: Player = { ...solo, name: s.me.name || solo.name };
    if (!room) return {};
    if (keepCake && room.phase !== 'lobby') {
      // The kitchen closed on its own. My flags become my solo self's, and my buddy stays in the credits.
      const self = { ...me, color: s.me.color };
      const own = (id: string) => (id === s.me.id ? self.id : id);
      return {
        me: self, players: s.players.map((p) => (p.id === s.me.id ? self : { ...p, connected: false })), room: null, undos: 0, history: [],
        done: s.done.map(own), flags: s.flags.map((f) => ({ ...f, playerId: own(f.playerId) })),
        cake: { ...s.cake, toppings: s.cake.toppings.map((t) => ({ ...t, addedBy: own(t.addedBy) })) },
      };
    }
    const back = aside;
    aside = null;
    const { screen } = s;
    return { ...freshBake(), ...back, me, players: [me], room: null, undos: 0, together: false, screen: screen === 'build' ? 'landing' as const : screen };
  }),
  };
});

/** In the middle of something that shouldn't be snatched away. */
const busy = (s: GameState): boolean => Boolean(s.card || s.holding || s.moving || s.toolDrag);
// Both players are always on the same step. Anyone writing or placing something finishes first, then catches up.
useGame.subscribe((s) => {
  const step = s.room && s.phase === 'build' ? STEPS[s.room.step] : undefined;
  if (step && step !== s.step && !asked && !busy(s)) useGame.setState({ ...emptyHands, step });
});

// Keep the solo cake safe from a reload, or a phone closing the tab to save memory.
let writing = 0;
useGame.subscribe((s, was) => {
  // A solo cake waits as it was while its baker visits a shared kitchen.
  if (s.room || (s.cake === was.cake && s.flags === was.flags && s.step === was.step && s.screen === was.screen && s.candle === was.candle && !was.room)) return;
  clearTimeout(writing);
  writing = window.setTimeout(saveDraft, 250);
});
function saveDraft() {
  const { room, cake, flags, candle, bakeId, players, step, reached, screen } = useGame.getState();
  if (!room) writeDraft(reached ? { id: bakeId, cake, flags, candle, bakers: players, step: STEPS.indexOf(step), reached, baking: screen === 'build' } : null);
}
window.addEventListener('pagehide', saveDraft);

/** True while the saved copy matches what's on the table. */
export const useKept = (): boolean => useGame(({ kept, cake, flags, candle, players }) =>
  !!kept && kept.cake === cake && kept.flags === flags && kept.candle === candle && kept.names === names(players));

export const useCanUndo = (): boolean => useGame((s) => (s.room ? s.undos > 0 : s.history.some((h) => h.playerId === s.me.id)));

/** The other player, whether or not they're here right now. */
export const useBuddy = (): Player | undefined => useGame((s) => s.players.find((p) => p.id !== s.me.id));

/** Who to credit for something on the cake. */
export function useOwner(id: string | undefined): Player | undefined {
  return useGame((s) => s.players.find((p) => p.id === id));
}

/** True once every connected player has said the cake is finished. */
export const allDone = (s: Pick<GameState, 'players' | 'done'>): boolean =>
  s.players.filter((p) => p.connected).every((p) => s.done.includes(p.id));
