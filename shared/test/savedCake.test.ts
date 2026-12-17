import assert from 'node:assert/strict';
import { test } from 'node:test';
import { credit, MAX_FLAGS, parseSavedCake, sampleCake, sampleFlags, type SavedCake } from '../src';

const saved: SavedCake = {
  version: 1, id: 'one', savedAt: 1.79e12, cake: sampleCake, flags: sampleFlags, candle: 'striped', thumbnail: 'data:image/jpeg;base64,AA',
  bakers: [{ id: 'a', name: 'Robin', color: 'pink' }, { id: 'b', name: 'Sam', color: 'mint' }],
};
const trip = (v: unknown) => parseSavedCake(JSON.parse(JSON.stringify(v)));

test('a saved cake comes back exactly as it went in', () => {
  const back = trip(saved)!;
  assert.deepEqual(back.flags, saved.flags);
  assert.deepEqual(back.bakers, saved.bakers);
  assert.deepEqual(back.cake.tiers, saved.cake.tiers);
  assert.equal(back.cake.toppings.length, saved.cake.toppings.length);
  assert.deepEqual(trip(back), back);
});

test('a damaged cake is refused instead of crashing the viewer', () => {
  const { cake } = saved;
  for (const bad of [
    null, 'cake', [], {}, { ...saved, version: 9 }, { ...saved, cake: null }, { ...saved, savedAt: 'today' }, { ...saved, savedAt: 1e20 },
    { ...saved, cake: { ...cake, tiers: [] } }, { ...saved, cake: { ...cake, shape: 'hexagon' } },
    { ...saved, cake: { ...cake, tiers: [{ ...cake.tiers[0], frostingColor: 'constructor' }] } },
  ]) assert.equal(trip(bad), null);
});

test('bad toppings and flags are dropped, and the rest are kept', () => {
  const [flag] = sampleFlags;
  const back = trip({
    ...saved, candle: 'sparkler', thumbnail: 'javascript:alert(1)',
    cake: { ...sampleCake, toppings: [{ ...sampleCake.toppings[0], type: 'anvil' }, ...sampleCake.toppings.slice(1, 3)] },
    flags: [flag, flag, { ...flag, id: 'x', text: '   ' }, { ...flag, id: 'y', anchor: null }, ...Array.from({ length: 40 }, (_, i) => ({ ...flag, id: `f${i}` }))],
  })!;
  assert.equal(back.cake.toppings.length, 2);
  assert.equal(back.flags.length, MAX_FLAGS);
  assert.equal(new Set(back.flags.map((f) => f.id)).size, MAX_FLAGS);
  assert.equal(back.candle, 'numbers');
  assert.equal(back.thumbnail, '');
});

test('the credit line reads well with any number of names', () => {
  assert.equal(credit(saved.bakers), 'Robin & Sam');
  assert.equal(credit([{ name: '  Robin ' }, { name: '' }]), 'Robin');
  assert.equal(credit([]), 'a mystery baker');
});
