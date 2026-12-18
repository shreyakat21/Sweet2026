import { applyAction, applyChanges, type Bake, type CakeAction } from './cakeActions';
import type { FlagAction } from './flagActions';
import type { BakeChange } from './protocol';

export type Wish = CakeAction | FlagAction | { type: 'undo' };

export interface Pending {
  n: number;
  action: Wish;
  /** The cake as it looks once this is done. */
  after: Bake;
}

const same = (a: Bake, b: Bake): boolean => a === b || JSON.stringify([a.cake, a.flags]) === JSON.stringify([b.cake, b.flags]);

/**
 * One player's copy of the shared cake. Their own changes show right away, on
 * top of the last version the server confirmed, and settle into whatever the
 * server decides.
 */
export function createMirror(me: string, start: Bake, lastN: number) {
  let base = start;
  let n = lastN;
  let pending: Pending[] = [];

  const apply = (bake: Bake, action: Wish): Bake => (action.type === 'undo' ? bake : applyAction(bake, action, me));
  const replay = () => {
    let at = base;
    pending = pending.map((op) => ({ ...op, after: (at = apply(at, op.action)) }));
  };
  const settle = (until: number) => { pending = pending.filter((op) => op.n > until); };

  return {
    get view(): Bake {
      return pending.at(-1)?.after ?? base;
    },
    /** Make a change here first. Null when it wouldn't do anything. */
    make(action: Wish): Pending | null {
      const now = this.view;
      const after = apply(now, action);
      if (after === now && action.type !== 'undo') return null;
      const op = { n: ++n, action, after };
      pending.push(op);
      return op;
    },
    accept({ by, n: at, changes }: BakeChange): void {
      const next = applyChanges(base, changes);
      const first = pending[0];
      if (by === me) settle(at);
      // The usual case: the server agrees with what's already on screen, so nothing needs to redraw.
      if (by === me && first?.n === at && same(next, first.after)) {
        base = first.after;
        return;
      }
      base = next;
      replay();
    },
    refuse(at: number): void {
      pending = pending.filter((op) => op.n !== at);
      replay();
    },
    reset(bake: Bake): void {
      base = bake;
      pending = [];
    },
    /** The server has dealt with everything up to here, so nothing older is still waiting. */
    heard(until: number): void {
      if (!pending.some((op) => op.n <= until)) return;
      settle(until);
      replay();
    },
    /** After reconnecting: take the server's copy, and return the changes it never heard about. */
    catchUp(bake: Bake, heard: number): Pending[] {
      base = bake;
      n = Math.max(n, heard);
      settle(heard);
      replay();
      return pending;
    },
  };
}

export type Mirror = ReturnType<typeof createMirror>;
