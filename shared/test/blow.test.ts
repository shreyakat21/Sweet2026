import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blowConfig, candleOut, createBreath, createStrength, faceScore, type FaceScores } from '../src';

/** Plays a face at 20 checks a second and says when the candle went out, if it did. */
function play(scenes: [ms: number, face: FaceScores][]): number | null {
  const strength = createStrength(blowConfig.face);
  const breath = createBreath();
  let now = 0;
  for (const [ms, face] of scenes) {
    for (const end = now + ms; now < end; now += 50) {
      if (breath(strength(faceScore(face)), now).blown) return now;
    }
  }
  return null;
}

const calm = { mouthPucker: 0.1 };
const blow = { mouthPucker: 0.9 };

test('a steady blow puts the candle out after about 300ms', () => {
  const at = play([[1000, calm], [2000, blow]]);
  assert.ok(at !== null && at >= 1250 && at <= 1400, `went out at ${at}`);
});

test('rounded lips count as blowing too', () => {
  assert.ok(play([[1000, calm], [1000, { mouthFunnel: 0.8, cheekPuff: 0.2 }]]));
});

test('a quick pucker, a smile, and a yawn do not blow it out', () => {
  assert.equal(play([[1000, calm], [200, blow], [1000, calm]]), null);
  assert.equal(play([[1000, calm], [2000, { mouthPucker: 0.3, mouthSmileLeft: 0.9, mouthSmileRight: 0.9 }]]), null);
  assert.equal(play([[1000, calm], [2000, { mouthFunnel: 0.5, jawOpen: 0.95 }]]), null);
});

test('naturally pursed lips do not count until they push further', () => {
  const resting = { mouthPucker: 0.42 };
  assert.equal(play([[5000, resting]]), null);
  assert.ok(play([[2000, resting], [1000, { mouthPucker: 0.95 }]]));
});

test('blow together needs both players close in time', () => {
  const both = ['a', 'b'];
  assert.equal(candleOut({ a: 1000 }, both, true, 1000), false);
  assert.equal(candleOut({ a: 1000, b: 2900 }, both, true, 2900), true);
  assert.equal(candleOut({ a: 1000, b: 3100 }, both, true, 3100), false);
  assert.equal(candleOut({ a: 1000 }, both, false, 1000), true);
  assert.equal(candleOut({ stranger: 1000 }, both, false, 1000), false);
});
