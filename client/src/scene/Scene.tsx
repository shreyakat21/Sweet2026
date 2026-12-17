import { Suspense, useMemo, useState } from 'react';
import { ContactShadows, PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { colors, playerColors, sampleCake, sampleFlags, TIER_HEIGHT } from '@sweet/shared';
import { CakeHands } from '../cake/CakeHands';
import { CakeModel } from '../cake/CakeModel';
import { CakeStand, PLATE_TOP } from '../cake/CakeStand';
import { DropIn } from '../cake/DropIn';
import { placeOn } from '../cake/placement';
import { stickAxis, stickLength } from '../flags/Flag';
import { FlagGrab } from '../flags/FlagHands';
import { reduceQuality, useQuality } from '../lib/quality';
import { allDone, STEPS, useGame } from '../store/game';
import { BakeryBackdrop } from './BakeryBackdrop';
import { CameraRig, FOV, type CameraView } from './CameraRig';
import { Effects } from './Effects';
import { Lighting } from './Lighting';
import { Table } from './Table';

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

/** Frames the cake for each screen, for wide and tall windows. */
function useView(wide: boolean): CameraView {
  const screen = useGame((s) => s.screen);
  const plate = useGame((s) => s.cake.plate);
  const tiers = useGame((s) => (s.reached > 0 ? s.cake.tiers.length : 0));
  const step = useGame((s) => s.step);
  const finished = useGame(allDone);
  const focus = useFlagFocus();
  if (screen === 'landing') {
    return wide
      ? { height: 1.75, distance: 9.6, shift: [0.2, 0], spin: true }
      : { height: 1.75, distance: 9.1, shift: [0, -0.04], spin: true };
  }
  if (screen === 'gallery') return { height: 1.75, distance: wide ? 11 : 10, spin: true };
  if (step === 'flags') {
    const top = PLATE_TOP[plate] + tiers * TIER_HEIGHT + 1.2;
    const distance = Math.max(wide ? 9.4 : 8.4, top * 2.7);
    if (finished) return { height: top / 2, distance, shift: [0, 0.06], spin: true };
    return { height: top / 2, distance, shift: wide ? [-0.13, 0] : [0, 0.15], polar: 1.26, focus };
  }
  // Fit the cake into the space above the builder panel.
  const tall = PLATE_TOP[plate] + tiers * TIER_HEIGHT + 0.3;
  return { height: tall / 2, distance: Math.max(wide ? 9 : 8.2, tall * 3.75), shift: [0, wide ? 0.14 : 0.09], polar: 1.14 };
}

/** The cake being built, with everything needed to decorate it. */
function WorkingCake() {
  const { cake, flags, step, beat, moving, hovered, selected, reached } = useGame();
  const finished = useGame(allDone);
  const standing = useMemo(
    () => (moving ? flags.map((f) => (f.id === moving.id ? { ...f, anchor: moving.anchor } : f)) : flags),
    [flags, moving],
  );
  // Before frosting, show bare layers so the sponge choices are visible.
  const bare = STEPS.indexOf(step) < STEPS.indexOf('frosting');
  const shown = useMemo(() => ({
    ...cake,
    tiers: bare ? cake.tiers.map((t) => ({ ...t, frosting: 'naked' as const, drip: 'none' as const })) : cake.tiers,
    toppings: moving ? cake.toppings.map((t) => (t.id === moving.id ? { ...t, anchor: moving.anchor } : t)) : cake.toppings,
  }), [cake, bare, moving]);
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
      onFlag={step === 'flags' && !finished ? (f) => <FlagGrab flag={f} /> : undefined}
    >
      {!finished && <CakeHands />}
    </CakeModel>
  );
}

function World() {
  const screen = useGame((s) => s.screen);
  const picked = useGame((s) => s.cake.plate);
  const quality = useQuality();
  const wide = useThree((s) => s.size.width > s.size.height);
  const building = screen === 'build';
  const plate = building ? picked : sampleCake.plate;

  return (
    <>
      <BakeryBackdrop />
      <Lighting shadowSize={quality.shadowSize} />
      <CameraRig {...useView(wide)} />
      <Table />
      <ContactShadows key={plate} position-y={0.006} scale={7} far={1.4} blur={2.2} opacity={0.5} color="#7a3a44" resolution={512} frames={120} />
      <DropIn key={`stand-${plate}`} height={1.6} squash={0.14}>
        <CakeStand type={plate} />
      </DropIn>
      <group position-y={PLATE_TOP[plate]}>
        {building ? <WorkingCake /> : <CakeModel key="sample" cake={sampleCake} flags={sampleFlags} />}
      </group>
      <Sparkles count={quality.sparkles} size={5} speed={0.35} scale={[6.5, 4.5, 6.5]} position-y={2.6} color={colors.butter} opacity={0.85} raycast={() => null} />
      <Effects quality={quality} />
    </>
  );
}

export function Scene() {
  const quality = useQuality();
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="absolute inset-0 grid place-items-center p-8 text-center font-bold">
        The oven went out for a moment. Refresh the page to relight it.
      </p>
    );
  }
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
