import { useEffect, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import type CameraControls from 'camera-controls';
import * as THREE from 'three';
import { anchorFromPoint, openSpot, playerColors, tierBase, type Anchor, type Topping } from '@sweet/shared';
import { pointAt } from '../net/room';
import { useGame, useOwner } from '../store/game';
import { RoundButton } from '../ui/RoundButton';
import { HeldFlag } from '../flags/FlagHands';
import { Crumbs } from './Crumbs';
import { BuddyBag } from './BuddyBag';
import { labelPosition } from './labelPosition';
import { placeOn } from './placement';
import { hitGeometry } from './tierGeometry';
import { ToppingModel } from './ToppingModel';
import { toppingDefs } from './toppings';

const TAP = 6; // pixels a click may travel before it counts as turning the cake
const ring = new THREE.RingGeometry(0.2, 0.235, 40).rotateX(-Math.PI / 2);

/** Upright items face whoever is placing them; others get a random turn. */
function draftRotation(anchor: Anchor, controls: CameraControls | null): number {
  const { tool, draft } = useGame.getState();
  if (!tool || !toppingDefs[tool].stands) return draft.rotation;
  return anchor.face === 'top' ? (controls?.azimuthAngle ?? 0) : 0;
}

/** Invisible surfaces that turn pointer positions into spots on the cake. */
function Surfaces() {
  const group = useRef<THREE.Group>(null);
  const shape = useGame((s) => s.cake.shape);
  const count = useGame((s) => s.cake.tiers.length);
  const controls = useThree((s) => s.controls) as CameraControls | null;

  const locate = (e: ThreeEvent<PointerEvent | MouseEvent>, tier: number): Anchor => {
    const p = group.current!.worldToLocal(e.point.clone());
    return anchorFromPoint(shape, count, tier, (e.face?.normal.y ?? 0) > 0.5 ? 'top' : 'side', [p.x, p.y, p.z]);
  };
  const onMove = (e: ThreeEvent<PointerEvent>, tier: number) => {
    e.stopPropagation(); // nothing behind the cake should react
    const s = useGame.getState();
    if (s.room) pointAt(locate(e, tier));
    if (s.moving) s.moveTo(locate(e, tier));
    else if (s.holding && e.buttons === 0) s.setGhost(openSpot(s.cake, s.flags.map((f) => f.anchor), locate(e, tier)));
    else if (s.tool && (s.toolDrag || e.buttons === 0)) s.setGhost(locate(e, tier));
    else if (s.ghost) s.setGhost(null);
  };
  const onClick = (e: ThreeEvent<MouseEvent>, tier: number) => {
    e.stopPropagation();
    if (e.delta > TAP) return;
    const s = useGame.getState();
    if (s.room) pointAt(locate(e, tier));
    if (s.step === 'tiers' || s.step === 'frosting' || s.step === 'drip') s.pickTier(tier);
    if (s.step === 'flags') {
      if (s.holding) s.plant(locate(e, tier));
      else s.lookAt(null);
      return;
    }
    if (s.step !== 'toppings') return;
    if (!s.tool) return s.select(null);
    const anchor = locate(e, tier);
    s.place(anchor, draftRotation(anchor, controls));
  };

  // Dropping a topping that was dragged out of the tray.
  useEffect(() => {
    const drop = (e: PointerEvent) => {
      const s = useGame.getState();
      if (!s.toolDrag) return;
      if (s.ghost && e.type === 'pointerup' && e.target instanceof HTMLCanvasElement) {
        s.place(s.ghost, draftRotation(s.ghost, controls));
      }
      s.endToolDrag();
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
    };
  }, [controls]);

  return (
    <group ref={group}>
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i} visible={false} geometry={hitGeometry(shape, i)} position-y={tierBase(i)}
          onPointerMove={(e) => onMove(e, i)} onClick={(e) => onClick(e, i)}
          onPointerOut={() => {
            if (useGame.getState().ghost) useGame.getState().setGhost(null);
          }}
        />
      ))}
    </group>
  );
}

/** Sprinkles have no single outline, so a hovered or picked pinch gets a ring instead. */
function PinchRing({ topping }: { topping: Topping }) {
  const cake = useGame((s) => s.cake);
  const owner = useOwner(topping.addedBy);
  const { position, quaternion } = placeOn(cake, topping.anchor);
  return (
    <mesh geometry={ring} position={position} quaternion={quaternion} scale={1.5} renderOrder={5}>
      <meshBasicMaterial color={playerColors[owner?.color ?? 'pink']} transparent depthTest={false} toneMapped={false} />
    </mesh>
  );
}

/** The held topping, floating just above where it will land. */
function Ghost() {
  const { ghost, tool, draft, cake, me } = useGame();
  const controls = useThree((s) => s.controls) as CameraControls | null;
  if (!ghost || !tool) return null;
  const { position, quaternion } = placeOn(cake, ghost);
  return (
    <group position={position} quaternion={quaternion}>
      <mesh geometry={ring} position-y={0.05} renderOrder={5}>
        <meshBasicMaterial color={playerColors[me.color]} transparent opacity={0.9} depthTest={false} toneMapped={false} />
      </mesh>
      <group position-y={0.14} rotation-y={draftRotation(ghost, controls)}>
        <ToppingModel type={tool} seed={draft.seed} face={ghost.face} />
      </group>
    </group>
  );
}

/** Grab area around one topping: hover to see who added it, drag to move it. */
function Grab({ topping }: { topping: Topping }) {
  const cake = useGame((s) => s.cake);
  const controls = useThree((s) => s.controls) as CameraControls | null;
  const { position, quaternion } = placeOn(cake, topping.anchor);
  const def = toppingDefs[topping.type];
  const busy = () => {
    const s = useGame.getState();
    return Boolean(s.tool || s.moving);
  };
  return (
    <group position={position} quaternion={quaternion}>
      <mesh
        visible={false} position-y={def.grab.y}
        onPointerOver={(e) => {
          if (useGame.getState().moving) return;
          if (!busy()) e.stopPropagation();
          useGame.getState().hover(topping.id);
        }}
        onPointerOut={() => {
          if (useGame.getState().hovered === topping.id) useGame.getState().hover(null);
        }}
        onPointerDown={(e) => {
          if (busy() || e.button !== 0) return;
          e.stopPropagation();
          if (controls) controls.enabled = false;
          useGame.getState().startMove(topping.id);
        }}
        onClick={(e) => { if (!busy()) e.stopPropagation(); }}
      >
        <sphereGeometry args={[def.grab.r * (def.scale ?? 1), 12, 8]} />
      </mesh>
    </group>
  );
}

function AddedBy({ topping }: { topping: Topping }) {
  const me = useGame((s) => s.me);
  const owner = useOwner(topping.addedBy);
  return (
    <div className="glass flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap">
      <span className="size-3 rounded-full" style={{ background: owner ? playerColors[owner.color] : '#ccc' }} />
      {toppingDefs[topping.type].label}, added by {owner?.id === me.id ? 'you' : (owner?.name || 'a baker')}
    </div>
  );
}

function Tooltip({ topping }: { topping: Topping }) {
  const cake = useGame((s) => s.cake);
  const { position } = placeOn(cake, topping.anchor);
  return (
    <group position={position}>
      <Html center calculatePosition={labelPosition} position={[0, 0.62, 0]} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
        <AddedBy topping={topping} />
      </Html>
    </group>
  );
}

function SelectedTools({ topping }: { topping: Topping }) {
  const sharing = useGame((s) => s.players.length > 1);
  const cake = useGame((s) => s.cake);
  const dispatch = useGame((s) => s.dispatch);
  const select = useGame((s) => s.select);
  const { position } = placeOn(cake, topping.anchor);
  const turn = (by: number) => dispatch({ type: 'topping:update', id: topping.id, rotation: topping.rotation + by });
  return (
    <group position={position}>
      <Html center calculatePosition={labelPosition} position={[0, 0.75, 0]} zIndexRange={[30, 20]}>
        <div className={`flex flex-col items-center gap-1.5 ${sharing ? '-translate-y-5' : ''}`}>
          {/* Fingers can't hover, so picking a topping tells whose it is too. */}
          {sharing && <AddedBy topping={topping} />}
          <div className="glass flex gap-1.5 rounded-full p-1.5">
            <RoundButton label="Turn left" icon="left" onClick={() => turn(Math.PI / 8)} />
            <RoundButton label="Turn right" icon="right" onClick={() => turn(-Math.PI / 8)} />
            <RoundButton label="Remove" icon="bin" onClick={() => { select(null); dispatch({ type: 'topping:remove', id: topping.id }); }} />
          </div>
        </div>
      </Html>
    </group>
  );
}

/** Everything that lets a player touch the cake. Lives inside the cake so it wobbles along. */
export function CakeHands() {
  const step = useGame((s) => s.step);
  const sharing = useGame((s) => s.room !== null);
  const toppings = useGame((s) => s.cake.toppings);
  const { hovered, selected, moving, tool, holding } = useGame();
  const controls = useThree((s) => s.controls) as CameraControls | null;
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    const release = () => {
      if (controls) controls.enabled = true;
      useGame.getState().endMove();
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [controls]);

  useEffect(() => {
    canvas.style.cursor = moving ? 'grabbing' : tool || holding ? 'copy' : hovered ? 'grab' : '';
    return () => { canvas.style.cursor = ''; };
  }, [canvas, moving, tool, holding, hovered]);

  const editing = step === 'toppings';
  const picked = toppings.find((t) => t.id === selected);
  const over = toppings.find((t) => t.id === hovered);
  return (
    <>
      <Surfaces />
      <Crumbs />
      {sharing && <BuddyBag />}
      {step === 'flags' && <HeldFlag />}
      {editing && (
        <>
          {toppings.map((t) => <Grab key={t.id} topping={t} />)}
          <Ghost />
          {[picked, over !== picked ? over : undefined].map((t) => t?.type === 'sprinkles' && !moving && <PinchRing key={t.id} topping={t} />)}
          {picked && !moving && <SelectedTools topping={picked} />}
          {over && over !== picked && !tool && <Tooltip topping={over} />}
        </>
      )}
    </>
  );
}
