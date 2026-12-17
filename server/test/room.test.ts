import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createMirror, TOPPINGS,
  type BakeChange, type CakeAction, type FlagAction, type Mirror, type Pending, type Wish,
} from '@sweet/shared';
import { Room } from '../src/room';

const top = (id: string, u = 0.3) => ({ id, type: 'cherry' as const, anchor: { tier: 0, face: 'top' as const, u, v: 0.8 }, rotation: 0, seed: 1, addedBy: 'x' });

function kitchen() {
  const room = new Room('BCDF');
  const a = room.join('Robin')!;
  const b = room.join('Sam')!;
  return { room, a, b };
}
function baking() {
  const k = kitchen();
  k.room.setReady(k.a.id, true);
  k.room.setReady(k.b.id, true);
  return k;
}

test('two players get pink and mint, and a third is turned away', () => {
  const { room, a, b } = kitchen();
  assert.deepEqual([a.color, b.color], ['pink', 'mint']);
  assert.equal(room.join('Third'), null);
  room.setColor(a.id, 'mint');
  assert.equal(room.player(a.id)!.color, 'pink', 'colors cannot match');
  room.setColor(a.id, 'sky');
  assert.equal(room.player(a.id)!.color, 'sky');
});

test('baking starts only when both are ready, and secrets stay on the server', () => {
  const { room, a, b } = kitchen();
  room.setReady(a.id, true);
  assert.equal(room.info.phase, 'lobby');
  room.setReady(b.id, true);
  assert.equal(room.info.phase, 'build');
  assert.ok(!JSON.stringify(room.info).includes(a.token));
});

test('players can only change their own flags, but share the toppings', () => {
  const { room, a, b } = baking();
  const flag = { id: 'f', text: 'Ran a 10K', color: 'pink' as const, playerId: a.id, anchor: { tier: 0, face: 'top' as const, u: 0.1, v: 0.5 } };
  assert.ok(room.change(a.id, 1, { type: 'flag:add', flag }));
  assert.equal(room.change(b.id, 1, { type: 'flag:remove', id: 'f' }), null);
  assert.equal(room.change(b.id, 2, { type: 'flag:edit', id: 'f', text: 'nope' }), null);
  assert.ok(room.change(a.id, 2, { type: 'topping:add', topping: top('t') }));
  assert.ok(room.change(b.id, 3, { type: 'topping:remove', id: 't' }));
});

test('undo only takes back your own work', () => {
  const { room, a, b } = baking();
  room.change(a.id, 1, { type: 'topping:add', topping: top('mine') });
  room.change(b.id, 1, { type: 'topping:add', topping: top('theirs', 0.7) });
  room.undo(a.id, 2);
  assert.deepEqual(room.state.cake.toppings.map((t) => t.id), ['theirs']);
  assert.equal(room.undo(a.id, 3), null);
});

test('the candle, the party, and a new cake each wait for the right players', () => {
  const { room, a, b } = baking();
  const first = room.info.bakeId;
  room.move(a.id, 'done');
  assert.equal(room.info.phase, 'build');
  room.move(b.id, 'done');
  assert.equal(room.info.phase, 'wish');
  assert.equal(room.change(a.id, 1, { type: 'plate', plate: 'stand' }), null, 'no baking by candlelight');
  room.setTogether(true);
  room.blow(a.id, 1000);
  room.blow(b.id, 9000);
  assert.equal(room.info.phase, 'wish', 'too far apart');
  room.blow(a.id, 9500);
  assert.equal(room.info.phase, 'celebrate');
  assert.equal(room.move(a.id, 'again'), false);
  assert.equal(room.move(b.id, 'again'), true);
  assert.equal(room.info.phase, 'build');
  assert.notEqual(room.info.bakeId, first);
});

test('a lost player keeps their seat, and the other can finish without them', () => {
  const { room, a, b } = baking();
  room.away(b.id, 5);
  assert.equal(room.emptySince, null);
  room.move(a.id, 'done');
  assert.equal(room.info.phase, 'wish');
  assert.equal(room.resume('wrong'), null);
  assert.equal(room.resume(''), null);
  assert.equal(room.resume(b.token)!.id, b.id);
  room.leave(b.id, 6);
  const back = room.join('Sam again')!;
  assert.equal(back.id, b.id, 'the same seat, so their flags are still theirs');
  assert.notEqual(back.token, b.token === back.token ? '' : b.token);
});

/** Two players editing at once over a slow line must end up with identical cakes. */
test('both screens always settle on the same cake as the server', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  for (let round = 0; round < 25; round++) {
    const { room, a, b } = baking();
    const { cake, flags } = room.state;
    const sides = [a, b].map(({ id }) => ({
      id, mirror: createMirror(id, structuredClone({ cake, flags }), 0) as Mirror, up: [] as Pending[], down: [] as ({ change: BakeChange } | { refused: number })[],
    }));
    const deliver = (side: (typeof sides)[number]) => {
      const op = side.up.shift();
      if (op) {
        const { n, action } = JSON.parse(JSON.stringify(op)) as Pending;
        const made = action.type === 'undo' ? room.undo(side.id, n) : room.change(side.id, n, action);
        if (made) for (const s of sides) s.down.push({ change: JSON.parse(JSON.stringify(made)) as BakeChange });
        else side.down.push({ refused: n });
      }
    };
    const hear = (side: (typeof sides)[number]) => {
      const news = side.down.shift();
      if (!news) return;
      if ('change' in news) side.mirror.accept(news.change);
      else side.mirror.refuse(news.refused);
    };
    const invent = (side: (typeof sides)[number]): Wish => {
      const { cake: c, flags: f } = side.mirror.view;
      const anchor = { tier: Math.floor(rand() * c.tiers.length), face: pick(['top', 'side'] as const), u: rand(), v: rand() };
      const id = `${side.id}-${rand()}`;
      const options: (CakeAction | FlagAction | { type: 'undo' })[] = [
        { type: 'topping:add', topping: { ...top(id), type: pick(TOPPINGS), anchor, addedBy: side.id } },
        { type: 'topping:add', topping: { ...top(id), type: pick(TOPPINGS), anchor, addedBy: side.id } },
        { type: 'flag:add', flag: { id, text: `Flag ${id}`, anchor, playerId: side.id, color: 'pink' } },
        { type: 'tier:add', tier: { ...c.tiers[0]! } },
        { type: 'tier:remove' },
        { type: 'tier:set', tiers: [0], patch: { frostingColor: pick(['mint', 'sky', 'peach'] as const) } },
        { type: 'shape', shape: pick(['round', 'square', 'heart'] as const) },
        { type: 'undo' },
      ];
      if (c.toppings.length) {
        options.push({ type: 'topping:remove', id: pick(c.toppings).id }, { type: 'topping:update', id: pick(c.toppings).id, anchor });
      }
      if (f.length) options.push({ type: 'flag:move', id: pick(f).id, anchor }, { type: 'flag:remove', id: pick(f).id });
      return pick(options);
    };
    for (let i = 0; i < 160; i++) {
      const side = pick(sides);
      const turn = rand();
      if (turn < 0.4) {
        const op = side.mirror.make(invent(side));
        if (op) side.up.push(op);
      } else if (turn < 0.7) deliver(side);
      else hear(side);
    }
    for (const side of sides) while (side.up.length) deliver(side);
    for (const side of sides) while (side.down.length) hear(side);
    const sorted = (bake: { cake: typeof cake; flags: typeof flags }) => JSON.parse(JSON.stringify([bake.cake, bake.flags]));
    for (const side of sides) assert.deepEqual(sorted(side.mirror.view), sorted(room.state), `round ${round}`);
  }
});
