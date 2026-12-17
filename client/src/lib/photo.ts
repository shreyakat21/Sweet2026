import * as THREE from 'three';
import { TIER_HEIGHT, tierRadius, type SavedCake } from '@sweet/shared';
import { placeOn } from '../cake/placement';
import { PLATE_TOP } from '../cake/CakeStand';
import { CLOTH } from '../flags/cloth';
import { stickAxis, stickLength } from '../flags/Flag';
import { flameHeight } from '../wish/Candle';
import { candleScale, clearestView, makeRoom } from '../wish/stage';
import type { Pose } from './pose';

const FOV = 24;
const POLAR = 1.36;

type Subject = Pick<SavedCake, 'cake' | 'flags' | 'candle'>;

interface Box { left: number; right: number; top: number; bottom: number; near: number }

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom));

/** Where each flag's cloth lands in a picture taken from `angle`, in scene units. */
function cloths(flags: { tip: THREE.Vector3 }[], angle: number): Box[] {
  return flags.map(({ tip }) => {
    const left = tip.x * Math.cos(angle) - tip.z * Math.sin(angle);
    return { left, right: left + CLOTH.w, top: tip.y, bottom: tip.y - CLOTH.h, near: tip.x * Math.sin(angle) + tip.z * Math.cos(angle) };
  });
}

/** How much writing is covered by other flags, the candle, or the cake. */
function covered(boxes: Box[], candle: Box, cake: Box[]): number {
  let sum = 0;
  boxes.forEach((b, i) => {
    for (const other of boxes.slice(i + 1)) sum += overlap(b, other);
    // Flags in front of the candle hide it; flags behind it are half hidden themselves.
    sum += overlap(b, candle) * (b.near > 0 ? 1.4 : 0.6);
    if (b.near < 0) for (const tier of cake) sum += overlap(b, tier);
  });
  return sum;
}

/** Camera that fits the cake, its candle, and every flag, from the side where the most flags can be read. */
function portrait({ cake, flags: planted, candle }: Subject, aspect: number, headroom: number): THREE.PerspectiveCamera {
  const front = clearestView(cake, planted, candle);
  const plate = PLATE_TOP[cake.plate];
  const rim = plate + cake.tiers.length * TIER_HEIGHT;
  const size = candleScale(cake, candle);
  const flags = makeRoom(cake, planted, candle, front).map((flag) => {
    const [x, y, z] = placeOn(cake, flag.anchor).position;
    return { tip: stickAxis(cake, flag.anchor).multiplyScalar(stickLength(flag.id)).add(new THREE.Vector3(x, y + plate, z)) };
  });
  const wax: Box = { left: -0.6 * size, right: 0.6 * size, bottom: rim, top: rim + flameHeight(candle) * size, near: 0 };
  const tiers = cake.tiers.map((_, i): Box => {
    const r = tierRadius(i);
    return { left: -r, right: r, bottom: plate + i * TIER_HEIGHT, top: plate + (i + 1) * TIER_HEIGHT, near: 0 };
  });
  let angle = front;
  let score = Infinity;
  // Stay near enough to the front that the numbers still read.
  for (let i = 0; i <= 24; i++) {
    const turn = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.7) / 12;
    const s = covered(cloths(flags, front + turn), wax, tiers) + Math.abs(turn) * 0.25;
    if (s < score) {
      score = s;
      angle = front + turn;
    }
  }
  const boxes = cloths(flags, angle);
  const half = Math.max(2.15, ...boxes.map((b) => Math.max(-b.left, b.right) + 0.08));
  const bottom = -0.3;
  const tallest = Math.max(wax.top, ...boxes.map((b) => b.top + 0.12));
  const top = bottom + (tallest - bottom) / (1 - headroom);
  const slope = Math.tan((FOV * Math.PI) / 360);
  const far = Math.max((top - bottom) / 2, half / aspect) / slope * 1.06 + 1;
  const middle = (top + bottom) / 2;
  const camera = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 60);
  camera.position.set(Math.sin(angle) * Math.sin(POLAR) * far, middle + Math.cos(POLAR) * far, Math.cos(angle) * Math.sin(POLAR) * far);
  camera.lookAt(0, middle, 0);
  camera.updateMatrixWorld();
  return camera;
}

/** Same tone curve as the live view, which a render to a texture skips. */
const develop = new THREE.ShaderMaterial({
  uniforms: { film: { value: null }, toneMappingExposure: { value: 1 } },
  depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D film;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main() {
      vec3 c = NeutralToneMapping(texture2D(film, vUv).rgb);
      gl_FragColor = sRGBTransferOETF(vec4(c, 1.0));
    }`,
});

function shoot(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, width: number, height: number): HTMLCanvasElement {
  const film = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const print = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const { autoClear } = gl;
  const target = gl.getRenderTarget();
  const undo: (() => void)[] = [];
  const pixels = new Uint8ClampedArray(width * height * 4);
  const paper = new THREE.Scene();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), develop);
  sheet.frustumCulled = false;
  paper.add(sheet);
  try {
    scene.updateMatrixWorld();
    scene.traverse((o) => {
      const back = (o.userData.pose as Pose | undefined)?.(camera.position);
      if (back) undo.push(back);
    });
    gl.autoClear = true;
    gl.setRenderTarget(film);
    gl.render(scene, camera);
    develop.uniforms.film!.value = film.texture;
    gl.setRenderTarget(print);
    gl.render(paper, camera);
    gl.readRenderTargetPixels(print, 0, 0, width, height, pixels);
  } finally {
    undo.reverse().forEach((back) => back());
    gl.autoClear = autoClear;
    gl.setRenderTarget(target);
    sheet.geometry.dispose();
    film.dispose();
    print.dispose();
  }
  // Textures are read bottom row first.
  const flipped = new Uint8ClampedArray(pixels.length);
  const row = width * 4;
  for (let y = 0; y < height; y++) flipped.set(pixels.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(flipped, width, height), 0, 0);
  return canvas;
}

let studio: { gl: THREE.WebGLRenderer; scene: THREE.Scene } | null = null;
export const openStudio = (next: typeof studio): void => { studio = next; };

/** Daylight portrait of the cake on the table: no fireworks, no buttons. `headroom` is the share of the top to leave empty. */
export function takePhoto(subject: Subject, width: number, height: number, headroom = 0): HTMLCanvasElement {
  if (!studio) throw new Error('The scene is not ready for photos');
  return shoot(studio.gl, studio.scene, portrait(subject, width / height, headroom), width, height);
}
