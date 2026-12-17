import * as THREE from 'three';
import { merge, part } from '../../lib/geometry';
import type { ToppingDef } from './define';

const THICK = 0.04;
type Stroke = [number, number][];

/** Each digit is piped as rounded strokes, like melted chocolate set on parchment. */
const strokes: Record<string, { lines: Stroke[]; closed?: boolean }> = {
  2: { lines: [
    [[-0.08, 0.215], [-0.062, 0.275], [0, 0.3], [0.065, 0.272], [0.078, 0.205], [0.04, 0.13], [-0.03, 0.06], [-0.085, 0.005]],
    [[-0.085, 0], [0, 0], [0.09, 0]],
  ] },
  0: { closed: true, lines: [[[0, 0.3], [0.075, 0.245], [0.09, 0.15], [0.075, 0.055], [0, 0], [-0.075, 0.055], [-0.09, 0.15], [-0.075, 0.245]]] },
  6: { lines: [[
    [0.06, 0.295], [-0.01, 0.262], [-0.066, 0.18], [-0.085, 0.09], [-0.05, 0.015], [0.015, 0], [0.076, 0.035],
    [0.082, 0.105], [0.035, 0.155], [-0.035, 0.145], [-0.078, 0.09],
  ]] },
};

export const DIGITS = [...'2026'];
export const digitX = (i: number): number => (i - 1.5) * 0.275;

/** The "2026" strokes in one color per digit, standing on y = 0. */
export function pipedDigits(tints: string[], thick = THICK): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  DIGITS.forEach((digit, i) => {
    const color = tints[i % tints.length]!;
    const { lines, closed = false } = strokes[digit]!;
    for (const line of lines) {
      const points = line.map(([px, py]) => new THREE.Vector3(px + digitX(i), py, 0));
      const curve = new THREE.CatmullRomCurve3(points, closed);
      parts.push(part(new THREE.TubeGeometry(curve, 48, thick, 12, closed), color));
      if (closed) continue;
      for (const end of [points[0]!, points[points.length - 1]!]) {
        parts.push(part(new THREE.SphereGeometry(thick, 12, 10), color, { position: [end.x, end.y, end.z] }));
      }
    }
  });
  return parts;
}

const geometry = merge(pipedDigits(['#5a2f20'])).translate(0, -0.15, 0);

export const numbers: ToppingDef = {
  label: '2026', looks: [geometry], material: 'glossy', grab: { y: 0.2, r: 0.34 },
  stands: { lift: 0.18, flat: 0.03 }, scale: 1.1,
};
