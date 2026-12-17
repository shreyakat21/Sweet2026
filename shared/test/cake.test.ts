import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  anchorFromPoint, applyCakeAction, newCake, recordEdit, resolveAnchor, SHAPES, starterTier, undoLast,
  type Cake, type CakeAction, type CakeEdit, type Topping,
} from '../src';

const berry = (id: string, tier = 0, by = 'a'): Topping => ({
  id, type: 'strawberry', anchor: { tier, face: 'top', u: 0.3, v: 0.9 }, rotation: 0, seed: 1, addedBy: by,
});

function session() {
  let cake: Cake = newCake(1);
  let history: CakeEdit[] = [];
  return {
    get cake() { return cake; },
    do(player: string, action: CakeAction) {
      const next = applyCakeAction(cake, action);
      if (next !== cake) history.push(recordEdit(player, cake, next));
      cake = next;
    },
    undo(player: string) { ({ cake, history } = undoLast(cake, history, player)); },
  };
}

test('a point on the surface survives the trip through an anchor', () => {
  for (const shape of SHAPES) {
    for (let i = 0; i < 24; i++) {
      for (const [face, v] of [['top', 0.85], ['side', 0.5]] as const) {
        const { position } = resolveAnchor(shape, { tier: 1, face, u: i / 24, v });
        const again = resolveAnchor(shape, anchorFromPoint(shape, 2, 1, face, position)).position;
        const off = Math.hypot(...position.map((p, k) => p - again[k]!));
        assert.ok(off < 0.02, `${shape} ${face} ${i}: off by ${off}`);
      }
    }
  }
});

test('toppings never end up under the tier above', () => {
  const s = session();
  s.do('a', { type: 'topping:add', topping: { ...berry('x'), anchor: { tier: 0, face: 'top', u: 0, v: 0 } } });
  s.do('a', { type: 'tier:add', tier: starterTier });
  assert.ok(s.cake.toppings[0]!.anchor.v > 0.7);
  s.undo('a');
  assert.equal(s.cake.toppings[0]!.anchor.v, 0);
});

test('removing a tier keeps its toppings, and undo puts them back', () => {
  const s = session();
  s.do('a', { type: 'tier:add', tier: starterTier });
  s.do('a', { type: 'topping:add', topping: berry('x', 1) });
  s.do('a', { type: 'tier:remove' });
  assert.equal(s.cake.toppings[0]!.anchor.tier, 0);
  s.undo('a');
  assert.equal(s.cake.tiers.length, 2);
  assert.equal(s.cake.toppings[0]!.anchor.tier, 1);
});

test('undo only touches your own work', () => {
  const s = session();
  s.do('a', { type: 'topping:add', topping: berry('mine') });
  s.do('b', { type: 'topping:add', topping: berry('theirs', 0, 'b') });
  s.undo('a');
  assert.deepEqual(s.cake.toppings.map((t) => t.id), ['theirs']);
});

test('undo skips a field your buddy changed afterwards', () => {
  const s = session();
  s.do('a', { type: 'plate', plate: 'board' });
  s.do('a', { type: 'shape', shape: 'heart' });
  s.do('b', { type: 'shape', shape: 'square' });
  s.undo('a');
  assert.equal(s.cake.shape, 'square');
  assert.equal(s.cake.plate, 'plate');
});

test('undoing a tier that now supports another leaves both standing', () => {
  const s = session();
  s.do('a', { type: 'tier:add', tier: starterTier });
  s.do('b', { type: 'tier:add', tier: starterTier });
  s.undo('a');
  assert.equal(s.cake.tiers.length, 3);
});
