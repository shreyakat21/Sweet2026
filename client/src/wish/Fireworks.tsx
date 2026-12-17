import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerColors, type PlayerColor } from '@sweet/shared';
import { sound } from '../lib/sound';
import { tick } from '../lib/tick';
import { flash, HUSH } from './mood';

const SLOTS = 8;
const RISE = 0.85;
const LASTS = 2.7;

type Pattern = 'ball' | 'heart' | 'star' | 'ring';
const patterns: Pattern[] = ['ball', 'heart', 'ball', 'star', 'ball', 'heart', 'ring', 'ball'];

const starPoint = (k: number): [number, number] => {
  const a = (k * Math.PI) / 5 + Math.PI / 2;
  const r = k % 2 ? 0.45 : 1.1;
  return [Math.cos(a) * r, Math.sin(a) * r];
};

/** Where spark `i` of `n` heads, at a distance of about 1. Flat patterns use x and y only. */
function aim(pattern: Pattern, i: number, n: number): THREE.Vector3 {
  const t = i / n;
  const loose = 0.96 + Math.random() * 0.08;
  // A fifth of the sparks fill the middle in the second color.
  const inner = i % 5 === 0;
  if (pattern === 'heart') {
    const a = t * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return new THREE.Vector3(x / 15, (y + 2) / 15, 0).multiplyScalar(loose * (inner ? 0.5 : 1));
  }
  if (pattern === 'star') {
    const k = Math.floor(t * 10);
    const [ax, ay] = starPoint(k);
    const [bx, by] = starPoint(k + 1);
    const f = t * 10 - k;
    return new THREE.Vector3(ax + (bx - ax) * f, ay + (by - ay) * f, 0).multiplyScalar(loose * (inner ? 0.45 : 1));
  }
  const y = 1 - 2 * (i + 0.5) / n;
  const a = i * 2.39996;
  const r = Math.sqrt(1 - y * y);
  const ball = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  if (pattern === 'ring' && !inner) return new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.32, Math.sin(a)).multiplyScalar(1.15 * loose);
  return ball.multiplyScalar(inner ? 0.45 : 0.85 + Math.random() * 0.2);
}

const vertexShader = /* glsl */ `
  attribute vec3 aim;
  attribute vec4 info; // slot, flat, random, order
  uniform float time, aspect;
  uniform vec3 origin[${SLOTS}];
  uniform vec3 colorA[${SLOTS}];
  uniform vec3 colorB[${SLOTS}];
  uniform float start[${SLOTS}];
  uniform float spread[${SLOTS}];
  varying vec3 vColor;
  varying vec2 vUv;

  vec3 spark(vec3 from, vec3 dir, float s) {
    s = max(s, 0.0);
    return from + dir * (1.0 - exp(-2.7 * s)) - vec3(0.0, 0.34 * s * s, 0.0);
  }
  vec3 climb(vec3 to, float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 from = vec3(to.x * 0.72, 0.4, to.z);
    float ease = 1.0 - (1.0 - t) * (1.0 - t);
    return mix(from, to, ease) + vec3(sin(t * 22.0) * 0.03, 0.0, 0.0);
  }
  void main() {
    int k = int(info.x + 0.5);
    float age = time - start[k];
    vec3 to = origin[k];
    vec3 head, tail;
    float glow, thick;
    if (age < ${RISE.toFixed(2)}) {
      // One rocket climbs, drawn by the first spark of the burst.
      float t = age / ${RISE.toFixed(2)};
      head = climb(to, t);
      tail = climb(to, t - 0.22);
      glow = step(info.w, 0.5) * step(0.0, age) * 1.1;
      thick = 0.04;
      vColor = vec3(2.4, 1.5, 0.7);
    } else {
      float s = age - ${RISE.toFixed(2)};
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 dir = (info.y > 0.5 ? right * aim.x + up * aim.y : aim) * spread[k];
      head = spark(to, dir, s);
      tail = spark(to, dir, s - 0.05 - 0.07 * smoothstep(0.0, 0.8, s));
      float life = 1.55 + info.z * 0.9;
      float fade = 1.0 - smoothstep(life * 0.45, life, s);
      float twinkle = mix(1.0, 0.55 + 0.45 * sin(time * 26.0 + info.z * 60.0), smoothstep(0.7, 1.2, s));
      glow = fade * twinkle;
      thick = mix(0.085, 0.045, smoothstep(0.0, 1.6, s));
      vec3 own = mod(info.w, 5.0) < 0.5 ? colorB[k] : colorA[k];
      vColor = mix(vec3(3.0, 2.7, 2.3), own, smoothstep(0.0, 0.22, s));
    }
    vColor *= glow;
    vUv = uv;
    vec4 a = projectionMatrix * viewMatrix * vec4(tail, 1.0);
    vec4 b = projectionMatrix * viewMatrix * vec4(head, 1.0);
    vec2 along = (b.xy / b.w - a.xy / a.w) * vec2(aspect, 1.0);
    along = length(along) > 1e-5 ? normalize(along) : vec2(0.0, 1.0);
    vec2 across = vec2(-along.y, along.x);
    vec4 p = mix(a, b, uv.y);
    float size = thick * projectionMatrix[1][1];
    // Widen sideways, and cap both ends so even a still spark is round.
    p.xy += (across * (uv.x - 0.5) * 2.0 + along * (uv.y - 0.5) * 2.0) * size / vec2(aspect, 1.0);
    gl_Position = glow < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : p;
  }`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float body = exp(-x * x * 5.0) * (1.0 - smoothstep(0.75, 1.0, x));
    float y = smoothstep(0.0, 0.8, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
    gl_FragColor = vec4(vColor * body * (0.15 + 0.85 * y) * smoothstep(0.0, 0.1, vUv.y), 1.0);
  }`;

/** Pastels wash out as light, so push them toward a richer version of the same hue. */
function vivid(color: string): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new THREE.Color(color);
  c.getHSL(hsl);
  return c.setHSL(hsl.h, 1, 0.56).multiplyScalar(3);
}

/** Fireworks behind the cake in the players' colors. The sparks are animated on the GPU. */
export function Fireworks({ tints, sparks }: { tints: PlayerColor[]; sparks: number }) {
  const clock = useRef({ time: 0, next: HUSH + 0.1, count: 0, bursts: [] as { at: number; color: string }[] });
  const palette = tints.length > 1 ? tints.map((t) => playerColors[t]) : [playerColors[tints[0] ?? 'pink'], playerColors.butter];

  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    const aims = new Float32Array(SLOTS * sparks * 3);
    const info = new Float32Array(SLOTS * sparks * 4);
    for (let s = 0; s < SLOTS; s++) {
      const pattern = patterns[s]!;
      const flat = pattern === 'heart' || pattern === 'star' ? 1 : 0;
      for (let i = 0; i < sparks; i++) {
        const k = s * sparks + i;
        aim(pattern, i, sparks).toArray(aims, k * 3);
        info.set([s, flat, Math.random(), i], k * 4);
      }
    }
    geometry.setAttribute('aim', new THREE.InstancedBufferAttribute(aims, 3));
    geometry.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4));
    geometry.instanceCount = SLOTS * sparks;
    const vectors = () => Array.from({ length: SLOTS }, () => new THREE.Vector3());
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {
        time: { value: 0 }, aspect: { value: 1 }, origin: { value: vectors() },
        colorA: { value: vectors() }, colorB: { value: vectors() },
        start: { value: new Array<number>(SLOTS).fill(-99) }, spread: { value: new Array<number>(SLOTS).fill(1) },
      },
    });
    return { geometry, material };
  }, [sparks]);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(({ camera, size }, delta) => {
    const c = clock.current;
    const u = material.uniforms;
    c.time += tick(delta);
    u.time!.value = c.time;
    u.aspect!.value = size.width / size.height;

    while (c.bursts[0] && c.bursts[0].at <= c.time) {
      const { color } = c.bursts.shift()!;
      flash.power = 1;
      flash.color = color;
      sound.burst();
    }
    if (c.time < c.next) return;
    const slot = c.count % SLOTS;
    if (c.time - u.start!.value[slot] < RISE + LASTS) return;

    // Launch behind the cake, alternating sides, wherever the camera is now.
    const wide = Math.min(1, size.width / size.height / 1.4);
    const side = (c.count % 2 ? 1 : -1) * (1.3 + Math.random() * 2.4) * wide;
    const back = 1.5 + Math.random() * 2.5;
    const away = Math.atan2(-camera.position.x, -camera.position.z);
    const x = Math.sin(away) * back - Math.cos(away) * side;
    const z = Math.cos(away) * back + Math.sin(away) * side;
    u.origin!.value[slot].set(x, 3.1 + Math.random() * 1.9, z);
    const main = palette[c.count % palette.length]!;
    const other = palette[(c.count + 1) % palette.length]!;
    for (const [list, tint] of [[u.colorA, main], [u.colorB, other]] as const) {
      const v = vivid(tint);
      list!.value[slot].set(v.r, v.g, v.b);
    }
    u.spread!.value[slot] = 1.25 + Math.random() * 0.55;
    u.start!.value[slot] = c.time;
    c.bursts.push({ at: c.time + RISE, color: main });
    sound.rocket();
    c.count++;
    // A big opening, then a gentle show for as long as they watch.
    c.next = c.time + (c.count < 14 ? 0.38 + Math.random() * 0.3 : 1.3 + Math.random() * 1.2);
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} raycast={() => null} />;
}
