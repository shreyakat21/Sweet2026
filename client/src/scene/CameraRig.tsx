import { useEffect, useRef } from 'react';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Spherical } from 'three';
import type { View } from '@sweet/shared';
import { calm } from '../lib/calm';
import { shareView, theirView } from '../net/room';
import { useGame } from '../store/game';
import { tick } from '../lib/tick';

export interface CameraView {
  /** Height of the point the camera looks at. */
  height: number;
  distance: number;
  /** Screen-space shift of the subject as a fraction of the view: +x right, +y up. */
  shift?: [number, number];
  spin?: boolean;
  /** Angle down from straight overhead, in radians. */
  polar?: number;
  /** Which side of the cake to face, in radians. With `spin`, faces it for a moment before turning. */
  azimuth?: number;
  /** Roughly how many seconds a move takes to settle. */
  ease?: number;
  /** Moves in on one spot, seen from the given angle around the cake. Null keeps the current angle. */
  focus?: { x: number; y: number; z: number; azimuth: number | null } | null;
}

export const FOV = 30;
const { ACTION } = CameraControlsImpl;

/** Orbit around the cake within limits, gliding to a new view when it changes. */
export function CameraRig({ height, distance, shift = [0, 0], spin = false, polar = 1.36, azimuth: facing, ease = 0.45, focus = null }: CameraView) {
  const controls = useRef<CameraControls>(null);
  const held = useRef(false);
  const started = useRef(false);
  const focused = useRef(false);
  const pause = useRef(0);
  const azimuth = facing ?? (spin ? null : 0);
  const aspect = useThree((s) => s.size.width / s.size.height);
  // Back away on narrow screens so the cake still fits.
  const reach = distance * Math.max(1, 1.02 / aspect);
  const [sx, sy] = shift;

  const shared = useGame((s) => s.room !== null && s.screen === 'build');
  /** Last view either player chose since the camera was last sent somewhere new. */
  const chosen = useRef<View | null>(null);
  const followed = useRef(0);
  const scene = useRef('');
  const turnTo = (view: View) => {
    const c = controls.current;
    if (!c) return;
    const now = c.getSpherical(new Spherical(), true);
    const turn = view.azimuth - now.theta;
    // Come around by the shorter way.
    void c.rotateTo(now.theta + Math.atan2(Math.sin(turn), Math.cos(turn)), view.polar, true);
    void c.dollyTo(view.zoom * reach, true);
  };
  const tellBuddy = () => {
    const c = controls.current;
    if (!c || !shared) return;
    const { theta, phi, radius } = c.getSpherical(new Spherical(), true);
    chosen.current = { azimuth: theta, polar: phi, zoom: radius / reach };
    shareView(chosen.current);
  };

  const key = focus && `${focus.x},${focus.y},${focus.z},${focus.azimuth}`;
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    // A window that only changed size keeps whatever view the players picked.
    const going = [height, distance, sx, sy, polar, azimuth, spin, key].join();
    if (scene.current !== going) chosen.current = null;
    scene.current = going;
    if (focus) {
      c.normalizeRotations();
      const now = c.azimuthAngle;
      // Swing around whichever way is shorter.
      const turn = focus.azimuth === null ? 0 : Math.atan2(Math.sin(focus.azimuth - now), Math.cos(focus.azimuth - now));
      void c.rotateTo(now + turn, 1.3, true);
      void c.moveTo(focus.x, focus.y, focus.z, true);
      void c.dollyTo(reach * 0.62, true);
      focused.current = true;
      return;
    }
    const animate = started.current;
    started.current = true;
    c.minDistance = reach * 0.6;
    c.maxDistance = reach * 1.25;
    const viewHeight = 2 * reach * Math.tan((FOV * Math.PI) / 360);
    void c.moveTo(0, height, 0, animate);
    void c.dollyTo(reach, animate);
    void c.rotatePolarTo(polar, animate);
    if (azimuth !== null && !focused.current) {
      pause.current = spin ? 5 : 0;
      // Come around by the shorter way.
      c.normalizeRotations();
      const turn = azimuth - c.azimuthAngle;
      void c.rotateAzimuthTo(c.azimuthAngle + Math.atan2(Math.sin(turn), Math.cos(turn)), animate);
    }
    focused.current = false;
    void c.setFocalOffset(-sx * viewHeight * aspect, sy * viewHeight, 0, animate);
    if (chosen.current) turnTo(chosen.current);
  }, [height, reach, sx, sy, aspect, polar, azimuth, spin, key]);

  useFrame(() => {
    const view = theirView.now;
    if (!view || !shared || held.current || view.seq === followed.current) return;
    const { moving, toolDrag } = useGame.getState();
    if (moving || toolDrag) return;
    followed.current = view.seq;
    chosen.current = view;
    pause.current = spin ? 2 : 0;
    turnTo(view);
  });

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c || !spin || held.current || calm()) return;
    pause.current -= tick(delta);
    if (pause.current <= 0) c.azimuthAngle += tick(delta) * 0.22;
  });

  return (
    <CameraControls
      ref={controls} makeDefault smoothTime={ease}
      minPolarAngle={0.65} maxPolarAngle={1.5}
      // Rotate and zoom only; panning stays off so the cake can't be lost.
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.NONE, right: ACTION.NONE, wheel: ACTION.DOLLY }}
      touches={{ one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE }}
      onControl={tellBuddy}
      onControlStart={() => { held.current = true; }}
      onControlEnd={() => { held.current = false; }}
    />
  );
}
