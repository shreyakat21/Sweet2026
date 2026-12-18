import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyAction, MAX_TOPPINGS, newCake, parseCakeAction, parseSavedCake, recordEdit, resolveAnchor, surpriseCake, undoLast, type Bake,
} from '../src';

test('every surprise is a proper cake with room for the candle', () => {
  const looks = new Set<string>();
  for (let seed = 0; seed < 400; seed++) {
    const { cake } = applyAction({ cake: newCake(1), flags: [] }, { type: 'surprise', seed, by: 'me' }, 'me');
    assert.deepEqual(parseSavedCake({ version: 1, id: 'x', savedAt: 0, cake })?.cake, cake, `seed ${seed} survives the checks`);
    assert.ok(cake.toppings.length >= 4 && cake.toppings.length <= MAX_TOPPINGS / 2, `seed ${seed} has ${cake.toppings.length} toppings`);
    const spots = cake.toppings.map((t) => ({ t, at: resolveAnchor(cake.shape, t.anchor).position }));
    for (const { t, at } of spots) {
      if (t.anchor.face === 'top' && t.anchor.tier === cake.tiers.length - 1) assert.ok(Math.hypot(at[0], at[2]) > 0.2, `seed ${seed} covers the candle`);
    }
    for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) {
      const [p, q] = [spots[i]!.at, spots[j]!.at];
      assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.2, `seed ${seed}: toppings ${i} and ${j} overlap`);
    }
    looks.add(JSON.stringify([cake.shape, cake.tiers]));
  }
  assert.ok(looks.size > 300, `${looks.size} different cakes`);
  assert.deepEqual(surpriseCake(7, 'me'), surpriseCake(7, 'me'));
});

test('one undo brings back the cake a surprise replaced, buddy toppings and all', () => {
  let bake: Bake = { cake: newCake(5), flags: [] };
  for (const [i, by] of ['me', 'buddy'].entries()) {
    bake = applyAction(bake, { type: 'topping:add', topping: { id: `t${i}`, type: 'cherry', anchor: { tier: 0, face: 'top', u: i / 3, v: 0.5 }, rotation: 0, seed: 1, addedBy: by } }, by);
  }
  bake = applyAction(bake, { type: 'flag:add', flag: { id: 'f', text: 'Moved house', playerId: 'buddy', color: 'mint', anchor: { tier: 0, face: 'top', u: 0.8, v: 0.8 } } }, 'buddy');
  const after = applyAction(bake, { type: 'surprise', seed: 12, by: 'me' }, 'me');
  assert.equal(after.flags.length, 1, 'flags stay');
  assert.ok(!after.cake.toppings.some((t) => t.id === 't1'));
  const back = undoLast(after, [recordEdit('me', bake, after)], 'me');
  assert.deepEqual(back.cake, bake.cake);
});

test('a surprise from the network is credited to its sender', () => {
  assert.deepEqual(parseCakeAction({ type: 'surprise', seed: 3, by: 'someone else' }, 1, 'me'), { type: 'surprise', seed: 3, by: 'me' });
  for (const seed of [-1, 1.5, NaN, '3', null, 1e300]) assert.equal(parseCakeAction({ type: 'surprise', seed }, 1, 'me'), null);
});
