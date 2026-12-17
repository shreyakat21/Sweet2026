import { playerColors, type Anchor, type ToppingType } from '@sweet/shared';
import { LANDING_MS, PLANTING_MS, useGame } from '../store/game';

/** Little events worth a sound or a puff of crumbs, whoever caused them. */
export type Moment =
  | { kind: 'step' | 'frost' | 'tier' | 'gone' | 'card' | 'hello' | 'ready' | 'start' }
  | { kind: 'topping'; anchor: Anchor; color: string; type: ToppingType }
  | { kind: 'flag' | 'nudge'; anchor: Anchor; color: string }
  | { kind: 'poof'; anchor: Anchor; color: string };

const listeners = new Set<(m: Moment) => void>();
export function onMoment(listener: (m: Moment) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const emit = (m: Moment) => listeners.forEach((l) => l(m));

/** More than this at once is a cake being loaded, not somebody decorating. */
const A_FEW = 4;

const sameSpot = (a: Anchor, b: Anchor) => a === b || (a.tier === b.tier && a.face === b.face && a.u === b.u && a.v === b.v);

// Watching the cake itself covers my changes, my buddy's, and undo alike.
useGame.subscribe((s, was) => {
  for (const p of s.players) {
    const before = was.players.find((x) => x.id === p.id);
    if (!s.room || p.id === s.me.id) continue;
    if (p.connected && !before?.connected) emit({ kind: 'hello' });
    else if (p.ready && !before?.ready) emit({ kind: 'ready' });
  }
  if (s.room && was.room?.phase === 'lobby' && s.room.phase === 'build') emit({ kind: 'start' });

  if (s.screen !== 'build' || was.screen !== 'build' || s.bakeId !== was.bakeId || !s.room !== !was.room) return;
  if (s.step !== was.step) emit({ kind: 'step' });
  if (s.card && !was.card) emit({ kind: 'card' });
  if (s.phase !== 'build') return;

  const colorOf = (id: string) => playerColors[s.players.find((p) => p.id === id)?.color ?? 'pink'];
  const { cake } = s;
  if (cake !== was.cake) {
    if (cake.tiers.length > was.cake.tiers.length) setTimeout(() => emit({ kind: 'tier' }), LANDING_MS);
    else if (cake.tiers.length < was.cake.tiers.length) emit({ kind: 'gone' });
    else if (cake.plate !== was.cake.plate) setTimeout(() => emit({ kind: 'tier' }), LANDING_MS);
    else if (cake.shape !== was.cake.shape || JSON.stringify(cake.tiers) !== JSON.stringify(was.cake.tiers)) emit({ kind: 'frost' });
  }
  if (cake.toppings !== was.cake.toppings) {
    const before = new Map(was.cake.toppings.map((t) => [t.id, t]));
    const added = cake.toppings.filter((t) => !before.has(t.id));
    if (added.length <= A_FEW) {
      for (const t of added) setTimeout(() => emit({ kind: 'topping', anchor: t.anchor, color: colorOf(t.addedBy), type: t.type }), LANDING_MS);
    }
    for (const t of cake.toppings) {
      const old = before.get(t.id);
      if (old && !sameSpot(old.anchor, t.anchor)) emit({ kind: 'nudge', anchor: t.anchor, color: colorOf(t.addedBy) });
      before.delete(t.id);
    }
    for (const t of [...before.values()].slice(0, A_FEW)) emit({ kind: 'poof', anchor: t.anchor, color: colorOf(t.addedBy) });
  }
  if (s.flags !== was.flags) {
    const before = new Map(was.flags.map((f) => [f.id, f]));
    const added = s.flags.filter((f) => !before.has(f.id));
    if (added.length <= A_FEW) {
      for (const f of added) setTimeout(() => emit({ kind: 'flag', anchor: f.anchor, color: playerColors[f.color] }), PLANTING_MS);
    }
    for (const f of s.flags) before.delete(f.id);
    for (const f of [...before.values()].slice(0, A_FEW)) emit({ kind: 'poof', anchor: f.anchor, color: playerColors[f.color] });
  }
});
