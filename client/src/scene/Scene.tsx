import { Suspense, useState } from 'react';
import { ContactShadows, PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { colors, sampleCake } from '@sweet/shared';
import { CakeModel } from '../cake/CakeModel';
import { CakeStand, PLATE_TOP } from '../cake/CakeStand';
import { DropIn } from '../cake/DropIn';
import { reduceQuality, useQuality } from '../lib/quality';
import { useGame, type Screen } from '../store/game';
import { BakeryBackdrop } from './BakeryBackdrop';
import { CameraRig, FOV, type CameraView } from './CameraRig';
import { Effects } from './Effects';
import { Lighting } from './Lighting';
import { Table } from './Table';

/** How each screen frames the cake, for wide and tall windows. */
const views: Record<Screen, { wide: CameraView; tall: CameraView }> = {
  landing: {
    wide: { height: 1.75, distance: 9.6, shift: [0.2, 0], spin: true },
    tall: { height: 1.75, distance: 9.1, shift: [0, -0.04], spin: true },
  },
  build: {
    wide: { height: 0.6, distance: 9.4, shift: [0, 0.1], polar: 1.14 },
    tall: { height: 0.6, distance: 8.6, shift: [0, 0.08], polar: 1.1 },
  },
  gallery: {
    wide: { height: 1.75, distance: 11, spin: true },
    tall: { height: 1.75, distance: 10, spin: true },
  },
};

function World() {
  const screen = useGame((s) => s.screen);
  const picked = useGame((s) => s.plate);
  const quality = useQuality();
  const wide = useThree((s) => s.size.width > s.size.height);
  const plate = screen === 'build' ? picked : sampleCake.plate;

  return (
    <>
      <BakeryBackdrop />
      <Lighting shadowSize={quality.shadowSize} />
      <CameraRig {...views[screen][wide ? 'wide' : 'tall']} />
      <Table />
      <ContactShadows key={plate} position-y={0.006} scale={7} far={1.4} blur={2.2} opacity={0.5} color="#7a3a44" resolution={512} frames={120} />
      <DropIn key={`stand-${plate}`} height={1.6} squash={0.14}>
        <CakeStand type={plate} />
      </DropIn>
      {screen !== 'build' && (
        <group position-y={PLATE_TOP[plate]}><CakeModel cake={sampleCake} /></group>
      )}
      <Sparkles count={quality.sparkles} size={5} speed={0.35} scale={[6.5, 4.5, 6.5]} position-y={2.6} color={colors.butter} opacity={0.85} />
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
