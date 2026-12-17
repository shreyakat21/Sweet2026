import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerColors, type Anchor, type Flag as FlagData } from '@sweet/shared';
import { placeOn, type CakeBody } from '../cake/placement';
import { part, merge } from '../lib/geometry';
import { material } from '../lib/materials';
import { atRest, pose } from '../lib/pose';
import { tick } from '../lib/tick';
import { breeze, CLOTH, clothGeometry, clothMaterial } from './cloth';
import { drawFlag, flagFontReady } from './flagTexture';

const UP = new THREE.Vector3(0, 1, 0);

/** Small number from an id, so each flag has its own height and ripple. */
const spread = (id: string): number => ([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 1000) / 1000;

export const stickLength = (id: string): number => 0.9 + spread(id) * 0.6;

/** Which way the stick points: straight up on top, leaning out and up from a side. */
export function stickAxis(cake: CakeBody, anchor: Anchor): THREE.Vector3 {
  if (anchor.face === 'top') return UP.clone();
  const { quaternion } = placeOn(cake, anchor);
  return UP.clone().applyQuaternion(quaternion).multiplyScalar(0.62).add(UP).normalize();
}

const stick = (() => {
  const wood = '#e3b47c';
  return merge([
    part(new THREE.CylinderGeometry(0.021, 0.021, 1, 12).translate(0, 0.5, 0), wood),
    part(new THREE.SphereGeometry(0.021, 12, 8), wood, { position: [0, 1, 0] }),
  ]);
})();
const bead = new THREE.SphereGeometry(0.048, 16, 12);

let kept: THREE.Material | null = null;

function useCloth(text: string, color: string, phase: number): THREE.MeshStandardMaterial | null {
  const [font, setFont] = useState(false);
  useEffect(() => {
    let live = true;
    void flagFontReady().then(() => { if (live) setFont(true); });
    return () => { live = false; };
  }, []);
  const cloth = useMemo(() => (font ? clothMaterial(drawFlag(text, color), phase) : null), [font, text, color, phase]);
  useEffect(() => () => {
    if (!cloth) return;
    cloth.map?.dispose();
    // Hold on to one, so its compiled shader is ready and planting never stutters.
    kept ??= cloth;
    if (kept !== cloth) cloth.dispose();
  }, [cloth]);
  return cloth;
}

interface Props {
  cake: CakeBody;
  flag: Pick<FlagData, 'id' | 'text' | 'color' | 'anchor'>;
  delay?: number;
  /** Preview flags hover over the cake instead of poking in. */
  preview?: boolean;
  /** Grows slightly when hovered or picked. */
  lively?: boolean;
  /** Extra pieces that turn with the cloth, centered on it. */
  children?: ReactNode;
}

const PUSH = 0.2;

/** Toothpick flag whose cloth swivels on its stick to face the camera. */
export function Flag({ cake, flag, delay = 0, preview = false, lively = false, children }: Props) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const swivel = useRef<THREE.Group>(null);
  const time = useRef(-delay);
  const aimed = useRef(false);
  const { id, text, color, anchor } = flag;
  const length = stickLength(id);
  const cloth = useCloth(text, playerColors[color], spread(id) * 6);
  const { position, quaternion } = useMemo(() => ({
    position: placeOn(cake, anchor).position,
    quaternion: new THREE.Quaternion().setFromUnitVectors(UP, stickAxis(cake, anchor)),
  }), [cake, anchor]);

  useFrame(({ camera, clock }, delta) => {
    breeze.value = clock.elapsedTime;
    if (!root.current || !body.current || !swivel.current) return;
    const dt = tick(delta);

    const eye = root.current.worldToLocal(camera.position.clone());
    const target = Math.atan2(eye.x, eye.z);
    const turn = swivel.current.rotation;
    const diff = Math.atan2(Math.sin(target - turn.y), Math.cos(target - turn.y));
    turn.y += aimed.current ? diff * (1 - Math.exp(-dt * 7)) : diff;
    aimed.current = true;
    const size = THREE.MathUtils.damp(swivel.current.scale.x, lively ? 1.12 : 1, 12, dt);
    swivel.current.scale.setScalar(size);

    const b = body.current;
    if (preview) {
      b.visible = true;
      b.position.y = 0.1 + Math.sin(clock.elapsedTime * 4) * 0.025;
      return;
    }
    if (time.current > 2) return;
    time.current += dt;
    const t = time.current;
    b.visible = t > 0;
    if (t < PUSH) {
      b.position.y = 0.9 * (1 - (Math.max(t, 0) / PUSH) ** 2);
      return;
    }
    // Pokes a touch too deep, springs back, and shivers.
    const s = t - PUSH;
    const decay = t > 2 ? 0 : Math.exp(-s * 5);
    b.position.y = -0.09 * decay * Math.cos(s * 20);
    b.rotation.set(0.1 * decay * Math.sin(s * 24), 0, 0.13 * decay * Math.sin(s * 21));
  });

  const posed = pose((lens) => {
    const turn = swivel.current?.rotation;
    if (!root.current || !turn) return undefined;
    const before = turn.y;
    const eye = root.current.worldToLocal(lens.clone());
    turn.y = Math.atan2(eye.x, eye.z);
    const back = atRest(body.current);
    return () => { turn.y = before; back(); };
  });

  return (
    <group ref={root} position={position} quaternion={quaternion} userData={posed}>
      <group ref={body} visible={false}>
        <mesh geometry={stick} material={material('matte', 'vertex')} position-y={-0.16} scale-y={length + 0.16} castShadow />
        <mesh geometry={bead} material={material('glossy', playerColors[color])} position-y={length + 0.03} castShadow />
        <group ref={swivel} position-y={length - CLOTH.h / 2 - 0.02}>
          {cloth && <mesh geometry={clothGeometry} material={cloth} castShadow />}
          {children}
        </group>
      </group>
    </group>
  );
}
