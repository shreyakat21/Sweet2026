import { useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLATE_TOP } from '../cake/CakeStand';
import { pose } from '../lib/pose';
import { tick } from '../lib/tick';
import { useGame } from '../store/game';
import { breathLevel } from '../wish/breath';
import { flameHeight } from '../wish/Candle';
import { flash, HUSH, moods } from '../wish/mood';
import { candleBase, candleScale } from '../wish/stage';

const REFLECTIONS = 0.7;
const GLOW = new THREE.Color('#ffa552');
const DUSK = new THREE.Color('#9d8cf5');

/** Warm key, soft fill, cool rim, plus softbox reflections rendered locally. Dims for the wish. */
export function Lighting({ shadowSize }: { shadowSize: number }) {
  const lamps = useRef<(THREE.Light | null)[]>([]);
  const veil = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const level = useRef<Record<'lights' | 'reflections' | 'room' | 'veil', number>>({ ...moods.build });
  const since = useRef({ phase: 'build', time: 0 });

  useFrame(({ scene, clock, camera }, delta) => {
    const dt = tick(delta);
    const { screen, phase, cake, candle } = useGame.getState();
    const now = screen === 'build' ? phase : 'build';
    if (since.current.phase !== now) since.current = { phase: now, time: 0 };
    const time = (since.current.time += dt);

    const mood = now === 'celebrate' && time < HUSH ? moods.wish : moods[now];
    const l = level.current;
    for (const key of ['lights', 'reflections', 'room', 'veil'] as const) l[key] = THREE.MathUtils.damp(l[key], mood[key], 2.6, dt);
    for (const lamp of lamps.current) {
      if (!lamp) continue;
      lamp.intensity = lamp.userData.full * l.lights;
      lamp.color.set(lamp.userData.day).lerp(DUSK, (1 - l.lights) * 0.85);
    }
    scene.environmentIntensity = REFLECTIONS * l.reflections;
    scene.backgroundIntensity = l.room;
    if (veil.current) {
      veil.current.visible = l.veil > 0.01;
      (veil.current.material as THREE.MeshBasicMaterial).opacity = l.veil;
    }

    // One light does both jobs. Adding lights later would stall while every material recompiles.
    const g = glow.current;
    if (!g) return;
    if (now === 'celebrate' && time > HUSH) {
      flash.power *= Math.exp(-dt * 3.2);
      g.position.set(0, 6, 0);
      g.color.set(flash.color);
      g.intensity = flash.power * 26;
      return;
    }
    const lit = now === 'wish' && time > 1.15;
    const t = clock.elapsedTime;
    const flicker = 1 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7) + breathLevel.get() * 0.3 * Math.sin(t * 41);
    const target = lit ? 11 * flicker * (1 - breathLevel.get() * 0.45) : 0;
    g.intensity = THREE.MathUtils.damp(g.intensity, target, lit ? 9 : 20, dt);
    g.color.copy(GLOW);
    const scale = candleScale(cake, candle);
    // A little toward the viewer, so the side they see catches the glow.
    const { x, z } = camera.position;
    const out = 0.75 / Math.max(0.01, Math.hypot(x, z));
    g.position.set(x * out, PLATE_TOP[cake.plate] + candleBase(cake) + (flameHeight(candle) + 0.35) * scale, z * out);
  });

  // Photos are taken in daylight. The next frame sets the mood again.
  const daylight = pose(() => {
    for (const l of lamps.current) {
      if (!l) continue;
      l.intensity = l.userData.full;
      l.color.set(l.userData.day);
    }
    const scene = veil.current?.parent;
    if (veil.current) veil.current.visible = false;
    if (glow.current) glow.current.intensity = 0;
    if (scene instanceof THREE.Scene) {
      scene.environmentIntensity = REFLECTIONS;
      scene.backgroundIntensity = 1;
    }
  });

  const lamp = (i: number, full: number, day: string) => ({
    ref: (light: THREE.Light | null) => { lamps.current[i] = light; },
    intensity: full,
    userData: { full, day },
  });
  return (
    <>
      <hemisphereLight {...lamp(0, 0.55, '#fff6ea')} groundColor="#ffc9c9" />
      <directionalLight
        {...lamp(1, 2.1, '#ffe3bd')} position={[4.5, 7.5, 5]} castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.025} shadow-radius={5}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-4}
        shadow-camera-near={1} shadow-camera-far={20}
      />
      <directionalLight {...lamp(2, 0.5, '#ffe6e0')} position={[-6, 3.5, 3]} />
      <directionalLight {...lamp(3, 1.2, '#dccfff')} position={[-3, 5, -7]} />
      <mesh ref={veil} userData={daylight} visible={false} renderOrder={-10} raycast={() => null}>
        <sphereGeometry args={[30, 24, 16]} />
        <meshBasicMaterial color="#2a1c52" side={THREE.BackSide} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight ref={glow} intensity={0} distance={14} decay={2} />
      <Environment resolution={256} frames={1} environmentIntensity={REFLECTIONS}>
        <color attach="background" args={['#e8c9c0']} />
        <Lightformer form="rect" intensity={4} color="#fff1dc" position={[4, 5, 4]} scale={[5, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2} color="#ffe0ec" position={[-6, 2, 2]} scale={[4, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1} color="#f6e4ee" position={[0, 4, -7]} scale={[8, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={1.1} color="#ffffff" position={[0, 8, 0]} scale={4} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}
