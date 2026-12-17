import * as THREE from 'three';
import { colors } from '@sweet/shared';

/**
 * A simple round bakery built once, photographed into a cube map, and then shown
 * out of focus behind the cake. This gives a soft-focus room in every direction
 * at no per-frame cost. Distances are measured from the cake.
 */
const R = 10;
const FLOOR = -4.6;
const CEILING = 6.5;

const flat = (color: string, boost = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(boost), side: THREE.DoubleSide });
const solid = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });

/** Places children against the wall at an angle, facing the cake. Angle 0 is behind the cake. */
function station(angle: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(Math.sin(angle) * R, 0, -Math.cos(angle) * R);
  g.rotation.y = -angle;
  return g;
}

function add(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function archShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  s.closePath();
  return s;
}

function windowStation(angle: number): THREE.Group {
  const g = station(angle);
  const y = -2;
  add(g, new THREE.ShapeGeometry(archShape(4.5, 5.3), 24), solid(colors.cream), 0, y - 0.25, 0.3);
  add(g, new THREE.ShapeGeometry(archShape(3.9, 4.8), 24), flat('#cdeafb', 1.5), 0, y, 0.36);
  // Sunny street outside: hills and a pastel shopfront.
  add(g, new THREE.CircleGeometry(1.3, 24), flat(colors.mint, 1.25), -0.9, y + 0.5, 0.38);
  add(g, new THREE.PlaneGeometry(1.5, 1.9), flat(colors.peach, 1.35), 1.0, y + 0.95, 0.39);
  add(g, new THREE.CircleGeometry(0.45, 24), flat('#fff3c4', 3), -0.9, y + 3.5, 0.39);
  add(g, new THREE.BoxGeometry(0.14, 4.6, 0.1), solid(colors.cream), 0, y + 2.3, 0.45);
  add(g, new THREE.BoxGeometry(3.9, 0.14, 0.1), solid(colors.cream), 0, y + 2.4, 0.45);
  add(g, new THREE.BoxGeometry(4.9, 0.25, 0.9), solid('#f0cfa4'), 0, y - 0.2, 0.6);
  // Flower pots on the sill.
  for (const [x, c] of [[-1.4, colors.strawberry], [1.3, colors.lavender]] as const) {
    add(g, new THREE.CylinderGeometry(0.26, 0.2, 0.42, 16), solid('#e79a72'), x, y + 0.15, 0.75);
    add(g, new THREE.SphereGeometry(0.38, 16, 12), solid(colors.leaf), x, y + 0.6, 0.75);
    for (let i = 0; i < 5; i++) {
      add(g, new THREE.SphereGeometry(0.13, 10, 8), solid(c), x + Math.cos(i * 1.26) * 0.28, y + 0.72 + (i % 2) * 0.2, 1.0);
    }
  }
  // Striped awning.
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    const x = (i - (stripes - 1) / 2) * 0.6;
    const mat = solid(i % 2 ? colors.cream : colors.strawberry);
    const slope = add(g, new THREE.PlaneGeometry(0.6, 1.4), mat, x, y + 5.35, 0.95);
    slope.rotation.x = -0.9;
    add(g, new THREE.CircleGeometry(0.3, 20, Math.PI, Math.PI), mat, x, y + 4.92, 1.5);
  }
  return g;
}

function shelfStation(angle: number, flip: boolean): THREE.Group {
  const g = station(angle);
  const palette = [colors.strawberry, colors.mint, colors.lavender, colors.butter, colors.peach, colors.sky];
  add(g, new THREE.BoxGeometry(4.5, 5.4, 0.12), solid(flip ? '#d7f0e4' : '#e9def9'), 0, 0.3, 0.2);
  for (let s = 0; s < 4; s++) {
    const y = -2.1 + s * 1.35;
    add(g, new THREE.BoxGeometry(4.7, 0.14, 1), solid('#e0ab78'), 0, y, 0.6);
    for (let i = 0; i < 5; i++) {
      const x = -1.8 + i * 0.9;
      const c = palette[(i + s * 2 + (flip ? 3 : 0)) % palette.length]!;
      if ((i + s) % 3 === 0) {
        // Cupcake
        add(g, new THREE.CylinderGeometry(0.28, 0.2, 0.32, 18), solid(colors.caramel), x, y + 0.24, 0.65);
        add(g, new THREE.SphereGeometry(0.31, 18, 12), solid(c), x, y + 0.5, 0.65);
        add(g, new THREE.SphereGeometry(0.09, 10, 8), solid(colors.cherry), x, y + 0.84, 0.65);
      } else {
        // Candy jar
        add(g, new THREE.CylinderGeometry(0.31, 0.31, 0.72, 20), solid(c), x, y + 0.44, 0.65);
        add(g, new THREE.CylinderGeometry(0.33, 0.33, 0.14, 20), solid(colors.cream), x, y + 0.87, 0.65);
        add(g, new THREE.SphereGeometry(0.1, 10, 8), solid(colors.cream), x, y + 1.0, 0.65);
      }
    }
  }
  return g;
}

function buildRoom(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff4e6', '#ffe6d2', 3.1));
  const lamp = new THREE.PointLight('#ffdca8', 60, 40, 1.6);
  lamp.position.set(0, 4, 0);
  scene.add(lamp);

  const H = CEILING - FLOOR;
  add(scene, new THREE.CylinderGeometry(R + 0.2, R + 0.2, H, 96, 1, true), solid('#fdeccf'), 0, FLOOR + H / 2, 0);
  add(scene, new THREE.CylinderGeometry(R, R, 2, 96, 1, true), solid('#bfe6d3'), 0, FLOOR + 1, 0);
  add(scene, new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.16, 96, 1, true), solid(colors.cream), 0, FLOOR + 2.05, 0);
  const floor = add(scene, new THREE.CircleGeometry(R + 1, 64), solid('#e6bd97'), 0, FLOOR, 0);
  floor.rotation.x = -Math.PI / 2;
  const ceiling = add(scene, new THREE.CircleGeometry(R + 1, 64), solid('#fff3e4'), 0, CEILING, 0);
  ceiling.rotation.x = Math.PI / 2;

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    scene.add(windowStation(a + 0.42));
    scene.add(shelfStation(a + 0.42 + Math.PI / 3, i % 2 === 1));
  }
  // Pendant lamps between the stations.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const x = Math.sin(a) * 7.4;
    const z = -Math.cos(a) * 7.4;
    const y = 2.7 + (i % 2) * 0.6;
    add(scene, new THREE.SphereGeometry(0.24, 16, 12), flat('#ffdf9e', 5), x, y, z);
    add(scene, new THREE.ConeGeometry(0.55, 0.5, 24, 1, true), solid(i % 2 ? colors.mint : colors.strawberry), x, y + 0.32, z);
    add(scene, new THREE.CylinderGeometry(0.02, 0.02, 3, 6), solid(colors.cocoa), x, y + 2, z);
  }
  return scene;
}

const cubeTarget = (size: number) =>
  new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });

/** Wide-aperture lens blur: averages a disc of directions around each pixel. */
const lensBlur = (map: THREE.CubeTexture) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { map: { value: map }, aperture: { value: 0.03 } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform samplerCube map;
      uniform float aperture;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 side = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
        vec3 up = cross(side, d);
        vec3 sum = vec3(0.0);
        const int TAPS = 160;
        for (int i = 0; i < TAPS; i++) {
          float r = sqrt((float(i) + 0.5) / float(TAPS)) * aperture;
          float a = float(i) * 2.39996323;
          vec3 s = d + (side * cos(a) + up * sin(a)) * r;
          sum += textureLod(map, vec3(-s.x, s.yz), 1.5).rgb;
        }
        gl_FragColor = vec4(sum / float(TAPS), 1.0);
      }`,
  });

function disposeMeshes(scene: THREE.Scene) {
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

/** Photograph the room out of focus into a cube map. Caller owns the returned target. */
export function captureBakery(gl: THREE.WebGLRenderer): THREE.WebGLCubeRenderTarget {
  const sharp = cubeTarget(1024);
  const room = buildRoom();
  new THREE.CubeCamera(0.1, 50, sharp).update(gl, room);
  disposeMeshes(room);

  const soft = cubeTarget(512);
  const lens = new THREE.Scene();
  lens.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), lensBlur(sharp.texture)));
  new THREE.CubeCamera(0.1, 50, soft).update(gl, lens);
  disposeMeshes(lens);
  sharp.dispose();
  return soft;
}
