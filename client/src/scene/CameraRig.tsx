import { useEffect, useRef } from 'react';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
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
}

export const FOV = 30;
const { ACTION } = CameraControlsImpl;

/** Orbit around the cake within limits, gliding to a new view when it changes. */
export function CameraRig({ height, distance, shift = [0, 0], spin = false, polar = 1.36 }: CameraView) {
  const controls = useRef<CameraControls>(null);
  const held = useRef(false);
  const started = useRef(false);
  const aspect = useThree((s) => s.size.width / s.size.height);
  // Back away on narrow screens so the cake still fits.
  const reach = distance * Math.max(1, 1.02 / aspect);
  const [sx, sy] = shift;

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const animate = started.current;
    started.current = true;
    c.minDistance = reach * 0.6;
    c.maxDistance = reach * 1.25;
    const viewHeight = 2 * reach * Math.tan((FOV * Math.PI) / 360);
    void c.moveTo(0, height, 0, animate);
    void c.dollyTo(reach, animate);
    void c.rotatePolarTo(polar, animate);
    if (!spin) {
      // Come around to the front by the shorter way.
      c.normalizeRotations();
      void c.rotateAzimuthTo(0, animate);
    }
    void c.setFocalOffset(-sx * viewHeight * aspect, sy * viewHeight, 0, animate);
  }, [height, reach, sx, sy, aspect, polar, spin]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (c && spin && !held.current) c.azimuthAngle += tick(delta) * 0.22;
  });

  return (
    <CameraControls
      ref={controls} makeDefault smoothTime={0.45}
      minPolarAngle={0.65} maxPolarAngle={1.5}
      // Rotate and zoom only; panning stays off so the cake can't be lost.
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.NONE, right: ACTION.NONE, wheel: ACTION.DOLLY }}
      touches={{ one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE }}
      onControlStart={() => { held.current = true; }}
      onControlEnd={() => { held.current = false; }}
    />
  );
}
