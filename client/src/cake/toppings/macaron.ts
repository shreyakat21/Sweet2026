import { colors, macaronColors } from '@sweet/shared';
import { merge, part, turned } from '../../lib/geometry';
import type { ToppingDef } from './define';

const R = 0.185;

/** Domed shell with the ruffled "foot" that real macarons have. */
const shell = (() => {
  const foot: [number, number][] = [[0, 0], [R * 0.9, 0], [R * 1.04, 0.01], [R * 1.05, 0.026], [R * 0.99, 0.036]];
  const dome: [number, number][] = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 9) * (Math.PI / 2);
    return [i === 9 ? 0 : R * Math.cos(a) ** 0.55, 0.04 + 0.078 * Math.sin(a)];
  });
  return turned([...foot, ...dome], 80, (a, row) =>
    row >= 1 && row <= 4 ? 1 + 0.025 * Math.sin(a * 23) + 0.015 * Math.sin(a * 37 + row) : 1);
})();

const filling = turned([[0, 0], [R * 0.86, 0], [R * 0.95, 0.025], [R * 0.86, 0.05], [0, 0.05]], 40);

const looks = macaronColors.map((color) =>
  merge([
    part(shell, color, { position: [0, 0.125, 0], rotation: [Math.PI, 0.4, 0] }),
    part(filling, colors.cream, { position: [0, 0.117, 0] }),
    part(shell, color, { position: [0, 0.16, 0] }),
  ]).rotateX(0.1).rotateZ(0.06),
);

export const macaron: ToppingDef = {
  label: 'Macaron', looks, material: 'matte', grab: { y: 0.13, r: 0.21 },
};
