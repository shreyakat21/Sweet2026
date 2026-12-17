import * as THREE from 'three';
import { TOPPINGS, type ToppingType } from '@sweet/shared';
import { toppingDefs } from '../cake/toppings';
import { material } from './materials';

let thumbs: Record<ToppingType, string> | null = null;

/** Photograph each topping once for the tray, using the same models as the cake. */
export function toppingThumbs(): Record<ToppingType, string> {
  if (thumbs) return thumbs;
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(160, 160, false);
  gl.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#ffd9d0', 2.6));
  const key = new THREE.DirectionalLight('#fff0d8', 2.8);
  key.position.set(2, 3, 3);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 10);
  const out = {} as Record<ToppingType, string>;
  for (const type of TOPPINGS) {
    const def = toppingDefs[type];
    const mesh = new THREE.Mesh(def.looks[0], material(def.material, 'vertex'));
    scene.add(mesh);
    const ball = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere());
    const tilt = def.stands ? 0.12 : type === 'sprinkles' || type === 'flower' ? 1.05 : 0.5;
    const far = (ball.radius * 1.06) / Math.sin(THREE.MathUtils.degToRad(12));
    camera.position.set(0.12 * far, Math.sin(tilt) * far, Math.cos(tilt) * far).add(ball.center);
    camera.lookAt(ball.center);
    gl.render(scene, camera);
    out[type] = gl.domElement.toDataURL();
    scene.remove(mesh);
  }
  gl.dispose();
  gl.forceContextLoss();
  thumbs = out;
  return out;
}
