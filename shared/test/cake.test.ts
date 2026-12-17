import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  anchorFromPoint, applyCakeAction, applyFlagAction, cleanFlagText, FLAG_GAP, newCake, recordEdit, resolveAnchor, SHAPES, settleFlags, starterTier, undoLast,
  type Cake, type CakeAction, type Edit, type Flag, type FlagAction, type Topping,
} from '../src';

const berry = (id: string, tier = 0, by = 'a'): Topping => ({
  id, type: 'strawberry', anchor: { tier, face: 'top', u: 0.3, v: 0.9 }, rotation: 0, seed: 1, addedBy: by,
});

function session() {
  let cake: Cake = newCake(1);
  let flags: Flag[] = [];
  let history: Edit[] = [];
  return {
    get cake() { return cake; },
    get flags() { return flags; },
    do(player: string, action: CakeAction) {
      const next = applyCakeAction(cake, action);
      if (next !== cake) history.push(recordEdit(player, { cake, flags }, { cake: next, flags }));
      cake = next;
    },
    flag(player: string, action: FlagAction) {
      const next = applyFlagAction(cake, flags, action, player);
      if (next !== flags) history.push(recordEdit(player, { cake, flags }, { cake, flags: next }));
      flags = next;
    },
    undo(player: string) { ({ cake, flags, history } = undoLast({ cake, flags }, history, player)); },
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

const flag = (id: string, playerId = 'a', u = 0.25): Flag => ({
  id, playerId, text: `Did thing ${id}`, color: 'pink', anchor: { tier: 0, face: 'top', u, v: 0.5 },
});

test('flags dropped on the same spot spread out', () => {
  for (const shape of SHAPES) {
    const s = session();
    s.do('a', { type: 'shape', shape });
    for (let i = 0; i < 2; i++) s.do('a', { type: 'tier:add', tier: starterTier });
    for (let i = 0; i < 25; i++) s.flag('a', { type: 'flag:add', flag: flag(`f${i}`) });
    assert.equal(s.flags.length, 20);
    const at = s.flags.map((f) => resolveAnchor(shape, f.anchor).position);
    for (let i = 0; i < at.length; i++) {
      for (let j = 0; j < i; j++) {
        const d = Math.hypot(...at[i]!.map((p, k) => p - at[j]![k]!));
        assert.ok(d >= FLAG_GAP - 1e-9, `${shape} flags ${i} and ${j} are ${d} apart`);
      }
    }
  }
});

test('only the owner can change a flag', () => {
  const s = session();
  s.flag('a', { type: 'flag:add', flag: flag('x') });
  s.flag('b', { type: 'flag:edit', id: 'x', text: 'nope' });
  s.flag('b', { type: 'flag:remove', id: 'x' });
  assert.equal(s.flags[0]!.text, 'Did thing x');
  s.flag('a', { type: 'flag:edit', id: 'x', text: 'Better' });
  assert.equal(s.flags[0]!.text, 'Better');
  s.undo('a');
  assert.equal(s.flags[0]!.text, 'Did thing x');
});

test('a flag cannot be added in someone else\'s name', () => {
  const s = session();
  s.flag('b', { type: 'flag:add', flag: flag('x', 'a') });
  assert.equal(s.flags[0]!.playerId, 'b');
});

test('flags survive losing their tier', () => {
  const s = session();
  s.do('a', { type: 'tier:add', tier: starterTier });
  const high = { ...flag('x'), anchor: { tier: 1, face: 'side' as const, u: 0, v: 0.5 } };
  s.flag('a', { type: 'flag:add', flag: high });
  s.do('a', { type: 'tier:remove' });
  assert.equal(settleFlags(s.cake, s.flags)[0]!.anchor.tier, 0);
});

test('flag text is tidied and capped without splitting emoji', () => {
  assert.equal(cleanFlagText('  ran \n a   race '), 'ran a race');
  assert.equal([...cleanFlagText('\u{1F382}'.repeat(60))].length, 40);
  assert.equal(cleanFlagText('   '), '');
});
