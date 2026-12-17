import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type CameraControls from 'camera-controls';
import { playerColors, type Flag as FlagData } from '@sweet/shared';
import { labelPosition } from '../cake/labelPosition';
import { useGame, useOwner } from '../store/game';
import { RoundButton } from '../ui/RoundButton';
import { CLOTH } from './cloth';
import { Flag } from './Flag';

/** Grab area over a flag's cloth. Owners can drag or pick it; everyone can hover. */
export function FlagGrab({ flag }: { flag: FlagData }) {
  const controls = useThree((s) => s.controls) as CameraControls | null;
  const me = useGame((s) => s.me);
  const hovered = useGame((s) => s.hovered === flag.id);
  const selected = useGame((s) => s.selected === flag.id);
  const moving = useGame((s) => s.moving !== null);
  const owner = useOwner(flag.playerId);
  const mine = flag.playerId === me.id;
  const busy = () => {
    const s = useGame.getState();
    return Boolean(s.holding || s.moving);
  };
  return (
    <group position-x={CLOTH.w / 2}>
      <mesh
        visible={false}
        onPointerOver={(e) => {
          if (busy()) return;
          e.stopPropagation();
          useGame.getState().hover(flag.id);
        }}
        onPointerOut={() => {
          if (useGame.getState().hovered === flag.id) useGame.getState().hover(null);
        }}
        onPointerDown={(e) => {
          if (!mine || busy() || e.button !== 0) return;
          e.stopPropagation();
          if (controls) controls.enabled = false;
          useGame.getState().startMove(flag.id);
        }}
        onClick={(e) => {
          if (busy()) return;
          e.stopPropagation();
          // Fingers can't hover, so a tap on someone else's flag tells whose it is.
          if (!mine) useGame.getState().select(selected ? null : flag.id);
        }}
      >
        <boxGeometry args={[CLOTH.w, CLOTH.h, 0.12]} />
      </mesh>
      {selected && mine && !moving && (
        <Html center calculatePosition={labelPosition} position={[0, 0.48, 0]} zIndexRange={[30, 20]}>
          <div className="glass flex gap-1.5 rounded-full p-1.5">
            <RoundButton label="Reword this flag" icon="pen" onClick={() => useGame.getState().openCard(flag.id)} />
            <RoundButton label="Remove this flag" icon="bin" onClick={() => useGame.getState().flagAction({ type: 'flag:remove', id: flag.id })} />
          </div>
        </Html>
      )}
      {(mine ? hovered && !selected : hovered || selected) && !moving && (
        <Html center calculatePosition={labelPosition} position={[0, 0.42, 0]} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <div className="glass flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap">
            <span className="size-3 rounded-full" style={{ background: playerColors[flag.color] }} />
            {mine ? 'Your flag' : `${owner?.name || 'A baker'}'s flag`}
          </div>
        </Html>
      )}
    </group>
  );
}

/** The flag in your hand, following the cake's surface to the spot it will land. */
export function HeldFlag() {
  const { holding, ghost, cake, me } = useGame();
  if (!holding || !ghost) return null;
  return <Flag preview cake={cake} flag={{ ...holding, color: me.color, anchor: ghost }} />;
}
