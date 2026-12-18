import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ContactShadows, PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { colors, playerColors, sampleCake, sampleFlags, TIER_HEIGHT, type SavedCake } from '@sweet/shared';
import { CakeHands } from '../cake/CakeHands';
import { CakeModel } from '../cake/CakeModel';
import { CakeStand, PLATE_TOP } from '../cake/CakeStand';
import { DropIn } from '../cake/DropIn';
import { placeOn } from '../cake/placement';
import { stickAxis, stickLength } from '../flags/Flag';
import { FlagGrab } from '../flags/FlagHands';
import { openStudio } from '../lib/photo';
import { hide, pose } from '../lib/pose';
import { OvenOut } from '../ui/Trouble';
import { reduceQuality, useQuality } from '../lib/quality';
import { STEPS, useGame } from '../store/game';
import { Candle } from '../wish/Candle';
import { Fireworks } from '../wish/Fireworks';
import { candleBase, clearestView, makeRoom, candleScale } from '../wish/stage';
import { BakeryBackdrop } from './BakeryBackdrop';
import { CameraRig, FOV, type CameraView } from './CameraRig';
import { Effects } from './Effects';
import { Lighting } from './Lighting';
import { Table } from './Table';

/** Scenery left out of photos. */
function Offstage({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  return <group ref={ref} userData={pose(() => hide(ref.current))}>{children}</group>;
}

function PhotoBooth() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    openStudio({ gl, scene });
    return () => openStudio(null);
  }, [gl, scene]);
  return null;
}

/** Camera target for the flag picked from the list. */
function useFlagFocus(): CameraView['focus'] {
  const cake = useGame((s) => s.cake);
  const flag = useGame((s) => s.flags.find((f) => f.id === s.focus));
  return useMemo(() => {
    if (!flag) return null;
    const { position } = placeOn(cake, flag.anchor);
    const tip = stickAxis(cake, flag.anchor).multiplyScalar(stickLength(flag.id) * 0.75);
    const [x, y, z] = [position[0] + tip.x, position[1] + tip.y + PLATE_TOP[cake.plate], position[2] + tip.z];
    // A flag near the middle reads from anywhere, so leave the angle alone.
    const azimuth = Math.hypot(x, z) < 0.3 ? null : Math.atan2(x, z);
    return { x, y, z, azimuth };
  }, [cake, flag]);
}

/** Side of the cake that shows the candle best. */
function useCandleAngle(): number {
  const cake = useGame((s) => s.cake);
  const flags = useGame((s) => s.flags);
  const candle = useGame((s) => s.candle);
  return useMemo(() => clearestView(cake, flags, candle), [cake, flags, candle]);
}

/** Frames the cake for each screen, for wide and tall windows. */
function useView(wide: boolean, sideways: boolean): CameraView {
  const screen = useGame((s) => s.screen);
  const plate = useGame((s) => s.cake.plate);
  const tiers = useGame((s) => (s.reached > 0 ? s.cake.tiers.length : 0));
  const step = useGame((s) => s.step);
  const phase = useGame((s) => s.phase);
  const azimuth = useCandleAngle();
  const focus = useFlagFocus();
  const viewing = useGame((s) => s.viewing);
  const front = useMemo(() => (viewing ? clearestView(viewing.cake, viewing.flags, viewing.candle) : 0), [viewing]);
  if (screen === 'lobby' && !wide) return { height: 1.75, distance: 11.5, shift: [0, 0.3], spin: true };
  if (screen === 'landing' || screen === 'lobby') {
    return wide
      ? { height: 1.75, distance: 9.6, shift: [0.2, 0], spin: true }
      : { height: 1.75, distance: 9.1, shift: [0, -0.04], spin: true };
  }
  if (viewing) {
    const top = PLATE_TOP[viewing.cake.plate] + viewing.cake.tiers.length * TIER_HEIGHT + 1.1;
    return { height: top / 2, distance: Math.max(wide ? 9 : 8.4, top * 3), shift: [0, wide ? 0 : 0.04], azimuth: front, spin: true };
  }
  if (screen === 'gallery') return { height: 1.75, distance: wide ? 11 : 10, spin: true };
  if (sideways) {
    // A phone on its side: the panel takes the right half, so the cake gets the left.
    const top = PLATE_TOP[plate] + tiers * TIER_HEIGHT + (step === 'flags' || phase !== 'build' ? 1.2 : 0.3);
    const party = phase === 'celebrate';
    return {
      height: top / 2, distance: Math.max(9, top * (party ? 3.3 : 2.9)), shift: [-0.22, -0.05], ease: phase === 'build' ? undefined : 0.9,
      polar: party ? 1.45 : phase === 'wish' ? 1.3 : 1.14, azimuth: phase === 'wish' ? azimuth : undefined, spin: party, focus: step === 'flags' && phase === 'build' ? focus : null,
    };
  }
  const rim = PLATE_TOP[plate] + tiers * TIER_HEIGHT;
  if (phase === 'wish') return { height: rim + 0.4, distance: wide ? 8 : 7.6, shift: [0, wide ? 0.15 : 0.17], polar: 1.3, azimuth, ease: 0.8 };
  if (phase === 'celebrate') return { height: rim / 2 + 1.55, distance: wide ? Math.max(13, rim * 3.9) : Math.max(9.4, rim * 2.8), shift: [0, wide ? 0.11 : 0.09], polar: 1.45, spin: true, ease: 1.1 };
  if (step === 'flags') {
    const top = PLATE_TOP[plate] + tiers * TIER_HEIGHT + 1.2;
    const distance = Math.max(wide ? 9.4 : 8.4, top * 2.7);
    return { height: top / 2, distance, shift: wide ? [-0.13, 0] : [0, 0.15], polar: 1.26, focus };
  }
  // Fit the cake into the space above the builder panel.
  const tall = PLATE_TOP[plate] + tiers * TIER_HEIGHT + 0.3;
  return { height: tall / 2, distance: Math.max(wide ? 9 : 8.2, tall * 3.75), shift: [0, wide ? 0.14 : 0.09], polar: 1.14 };
}

/** A cake from the gallery, candle and all, just as it was finished. */
function KeptCake({ saved: { cake, flags, candle } }: { saved: SavedCake }) {
  const { toppings, standing, angle } = useMemo(() => {
    const side = clearestView(cake, flags, candle);
    return { angle: side, toppings: makeRoom(cake, cake.toppings, candle, side), standing: makeRoom(cake, flags, candle, side) };
  }, [cake, flags, candle]);
  const shown = useMemo(() => ({ ...cake, toppings }), [cake, toppings]);
  return (
    <CakeModel cake={shown} flags={standing}>
      <group position-y={candleBase(cake)} rotation-y={angle}>
        <Candle style={candle} lit={false} smoky={false} scale={candleScale(cake, candle)} />
      </group>
    </CakeModel>
  );
}

/** The cake being built, with everything needed to decorate it. */
function WorkingCake() {
  const { cake, flags, step, beat, moving, hovered, selected, reached, phase, candle } = useGame();
  const angle = useCandleAngle();
  const building = phase === 'build';
  const sharing = useGame((s) => s.room !== null);
  const standing = useMemo(() => {
    if (!building) return makeRoom(cake, flags, candle, angle);
    return moving ? flags.map((f) => (f.id === moving.id ? { ...f, anchor: moving.anchor } : f)) : flags;
  }, [cake, flags, moving, building, candle, angle]);
  // Before frosting, show bare layers so the sponge choices are visible.
  // Once a buddy has started decorating, only the sponge step takes the frosting off.
  const frosted = STEPS.indexOf('frosting');
  const bare = STEPS.indexOf(step) < frosted && (!sharing || step === 'tiers' || reached < frosted);
  const shown = useMemo(() => ({
    ...cake,
    tiers: bare ? cake.tiers.map((t) => ({ ...t, frosting: 'naked' as const, drip: 'none' as const })) : cake.tiers,
    toppings: !building ? makeRoom(cake, cake.toppings, candle, angle)
      : moving ? cake.toppings.map((t) => (t.id === moving.id ? { ...t, anchor: moving.anchor } : t)) : cake.toppings,
  }), [cake, bare, moving, building, candle, angle]);
  const players = useGame((s) => s.players);
  const outlines = useMemo(() => {
    const out: Record<string, string> = {};
    for (const id of [hovered, selected]) {
      const t = cake.toppings.find((x) => x.id === id);
      if (t) out[t.id] = playerColors[players.find((p) => p.id === t.addedBy)?.color ?? 'pink'];
    }
    return out;
  }, [hovered, selected, cake.toppings, players]);
  if (!reached) return null;
  return (
    <CakeModel
      cake={shown} flags={standing} beat={beat} outlines={outlines} lively={[hovered, selected]}
      onFlag={step === 'flags' && building ? (f) => <FlagGrab flag={f} /> : undefined}
    >
      {building ? <CakeHands /> : (
        <group position-y={candleBase(cake)} rotation-y={angle}>
          <Candle key={candle} style={candle} lit={phase === 'wish'} scale={candleScale(cake, candle)} />
        </group>
      )}
    </CakeModel>
  );
}

function World() {
  const screen = useGame((s) => s.screen);
  const picked = useGame((s) => s.cake.plate);
  const quality = useQuality();
  const wide = useThree((s) => s.size.width > s.size.height);
  const sideways = useThree((s) => s.size.height <= 500 && s.size.width / s.size.height >= 4 / 3);
  const building = screen === 'build';
  const phase = useGame((s) => s.phase);
  const players = useGame((s) => s.players);
  const tints = useMemo(() => players.map((p) => p.color), [players]);
  const viewing = useGame((s) => s.viewing);
  const plate = building ? picked : (viewing?.cake ?? sampleCake).plate;

  return (
    <>
      <BakeryBackdrop />
      <Lighting shadowSize={quality.shadowSize} />
      <PhotoBooth />
      <CameraRig {...useView(wide, sideways)} />
      <Table />
      <ContactShadows key={plate} position-y={0.006} scale={7} far={1.4} blur={2.2} opacity={0.5} color="#7a3a44" resolution={512} frames={120} />
      <DropIn key={`stand-${plate}`} height={1.6} squash={0.14}>
        <CakeStand type={plate} />
      </DropIn>
      <group position-y={PLATE_TOP[plate]}>
        {building ? <WorkingCake /> : viewing ? <KeptCake key={viewing.id} saved={viewing} /> : <CakeModel key="sample" cake={sampleCake} flags={sampleFlags} />}
      </group>
      {quality.sparkles > 0 && <Offstage><Sparkles count={quality.sparkles} size={5} speed={0.35} scale={[6.5, 4.5, 6.5]} position-y={2.6} color={colors.butter} opacity={0.85} raycast={() => null} /></Offstage>}
      {building && phase === 'celebrate' && <Offstage><Fireworks tints={tints} sparks={quality.fireworks} /></Offstage>}
      <Effects quality={quality} />
    </>
  );
}

export function Scene() {
  const quality = useQuality();
  const [failed, setFailed] = useState(false);
  useEffect(() => { document.documentElement.toggleAttribute('data-light', !quality.frost); }, [quality.frost]);
  if (failed) return <OvenOut />;
  return (
    <Canvas
      className="!absolute inset-0" shadows="percentage" dpr={quality.dpr}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: FOV, position: [0, 3.6, 9.4], near: 0.1, far: 60 }}
      onCreated={(state) => {
        state.gl.domElement.addEventListener('webglcontextlost', () => setFailed(true));
        if (import.meta.env.DEV) Object.assign(window, { __three: state });
      }}
    >
      <PerformanceMonitor bounds={() => [45, 58]} onDecline={reduceQuality} />
      <Suspense fallback={null}><World /></Suspense>
    </Canvas>
  );
}
