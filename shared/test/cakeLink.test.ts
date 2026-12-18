import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyAction, fromLink, MAX_FLAGS, MAX_TOPPINGS, packCake, resolveAnchor, sampleCake, sampleFlags, TOPPINGS, unpackCake,
  type Anchor, type Bake, type SavedCake, type Shape,
} from '../src';

const saved: SavedCake = {
  version: 1, id: 'one', savedAt: 1_790_000_040_000, cake: sampleCake, candle: 'striped', thumbnail: '',
  flags: sampleFlags.map((f, i) => ({ ...f, playerId: i % 2 ? 'b' : 'a' })),
  bakers: [{ id: 'a', name: 'Robin', color: 'pink' }, { id: 'b', name: 'Sam', color: 'mint' }],
};

const near = (shape: Shape, a: Anchor, b: Anchor, what: string) => {
  const [p, q] = [resolveAnchor(shape, a).position, resolveAnchor(shape, b).position];
  const off = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  assert.ok(off < 0.006, `${what} moved by ${off}`);
};

function check(from: SavedCake) {
  const packed = packCake(from);
  const back = unpackCake(packed)!;
  assert.ok(back, 'the link opens');
  assert.equal(back.savedAt, from.savedAt);
  assert.equal(back.candle, from.candle);
  assert.deepEqual(back.bakers.map((b) => [b.name, b.color]), from.bakers.map((b) => [b.name, b.color]));
  const { toppings, ...body } = back.cake;
  const { toppings: were, ...was } = from.cake;
  assert.deepEqual(body, was);
  assert.deepEqual(toppings.map((t) => t.type), were.map((t) => t.type));
  toppings.forEach((t, i) => {
    near(was.shape, t.anchor, were[i]!.anchor, `topping ${i}`);
    const turn = (t.rotation - were[i]!.rotation) / (Math.PI * 2);
    assert.ok(Math.abs(turn - Math.round(turn)) < 0.003, `topping ${i} turned`);
    if (t.type === 'sprinkles') assert.equal(t.seed, were[i]!.seed);
    for (const looks of [2, 3, 4, 5, 6]) if (t.type !== 'sprinkles') assert.equal(t.seed % looks, were[i]!.seed % looks);
  });
  assert.deepEqual(back.flags.map((f) => [f.text, f.color]), from.flags.map((f) => [f.text, f.color]));
  back.flags.forEach((f, i) => {
    near(was.shape, f.anchor, from.flags[i]!.anchor, `flag ${i}`);
    assert.equal(back.bakers.findIndex((b) => b.id === f.playerId), from.bakers.findIndex((b) => b.id === from.flags[i]!.playerId));
  });
  assert.equal(packCake(back), packed, 'sharing a shared cake gives the same link');
  return packed;
}

test('a cake comes out of its link the way it went in', () => {
  assert.ok(check(saved).length < 600);
  assert.ok(fromLink(unpackCake(packCake(saved))!));
  assert.ok(!fromLink(saved));
});

test('the fullest cake still fits, with emoji and every shape', () => {
  for (const shape of ['round', 'square', 'heart'] as const) {
    const cake = {
      ...sampleCake, shape, seed: 999_999,
      toppings: Array.from({ length: MAX_TOPPINGS }, (_, i) => ({
        id: `t${i}`, type: TOPPINGS[i % TOPPINGS.length]!, seed: 999_999 - i * 7919, rotation: i * 0.7 - 20, addedBy: i % 2 ? 'a' : 'b',
        anchor: { tier: 0, face: 'side' as const, u: i / MAX_TOPPINGS, v: 0.1 + (i % 7) * 0.1 },
      })),
    };
    let bake: Bake = { cake, flags: [] };
    for (let i = 0; i < MAX_FLAGS; i++) {
      const anchor: Anchor = { tier: i % 3, face: 'top', u: (i * 0.37) % 1, v: 0.9 };
      bake = applyAction(bake, { type: 'flag:add', flag: { id: `f${i}`, text: '🎂'.repeat(40), playerId: 'a', color: 'peach', anchor } }, 'a');
    }
    assert.equal(bake.flags.length, MAX_FLAGS);
    const packed = check({ ...saved, cake: bake.cake, flags: bake.flags, bakers: [{ id: 'a', name: '👩‍🍳 Zoë', color: 'sky' }, saved.bakers[1]!] });
    assert.ok(packed.length < 6000, `${packed.length} characters`);
  }
});

test('an unsigned solo cake with nothing on it works too', () => {
  check({ ...saved, bakers: [{ id: 'solo', name: '', color: 'pink' }], flags: [], cake: { ...sampleCake, toppings: [] } });
});

test('links survive chat apps, and broken ones are refused', () => {
  const packed = packCake(saved);
  assert.match(packed, /^[A-Za-z0-9_-]+[A-Za-z0-9]$/);
  for (let i = 0; i < packed.length; i++) assert.equal(unpackCake(packed.slice(0, i)), null, `cut at ${i}`);
  for (const bad of ['', '0', '%%%', 'hello0', `${packed}0`, `x${packed}`, '0'.repeat(50_000)]) assert.equal(unpackCake(bad), null);
  let opened = 0;
  for (let i = 0; i < packed.length - 1; i++) if (unpackCake(`${packed.slice(0, i)}${packed[i] === 'A' ? 'B' : 'A'}${packed.slice(i + 1)}`)) opened++;
  assert.ok(opened <= 1, `${opened} mistyped links opened`);
});

test('links people already shared keep opening', () => {
  const old = 'AQHHOHYAAAfqAQABAgAFUm9iaW4BA1NhbQMCAQAAAAABAQMCAgAaAhR7hRBrAmuFhU1yAsAAhYJ5YkAAAASAEQ9c1ACHIUKP1DWOEXXD1GqVIaj21J-cEdwp1NSjASj22QCqUVwp2VaxAY9c2au4UcKP2QG_AfXD2VbGZBJJgADNVDbbgBDUZFtugCHbVIAAgDHiZKSSgEHpVMklgFEAZO23gGIHdQo9OAAAAAD-dT1xOCkAAAEFdXCkOFEAAAEMdaPXOHoAAAETddcKOKMAAAEaAwAeuOZmEFJhbiBteSBmaXJzdCAxMEsYdcPmZhVMZWFybmVkIHRvIGJha2UgYnJlYWQAzM3mZhFNYWRlIGEgbmV3IGZyaWVuZGPc0';
  assert.deepEqual(unpackCake(old), unpackCake(packCake(saved)));
  assert.ok(unpackCake(old));
});
