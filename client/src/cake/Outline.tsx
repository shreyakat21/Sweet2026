import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const shells = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** Copy with fully smoothed normals, so the outline has no gaps at hard edges. */
function shellOf(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  let shell = shells.get(geometry);
  if (!shell) {
    shell = toCreasedNormals(geometry, Math.PI);
    shells.set(geometry, shell);
  }
  return shell;
}

/** Even-width colored outline: the back of the model, pushed outward in screen space. */
export function Outline({ geometry, color, width = 3 }: { geometry: THREE.BufferGeometry; color: string; width?: number }) {
  const size = useThree((s) => s.size);
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { color: { value: new THREE.Color() }, step: { value: new THREE.Vector2() } },
    vertexShader: `
      uniform vec2 step;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vec4 clip = projectionMatrix * view;
        // Sit just behind the model, so seeds and leaves don't get outlines of their own.
        vec4 behind = projectionMatrix * (view - vec4(0.0, 0.0, 0.018, 0.0));
        clip.z = behind.z / behind.w * clip.w;
        vec2 dir = (projectionMatrix * modelViewMatrix * vec4(normal, 0.0)).xy;
        clip.xy += dir / max(length(dir), 1e-5) * step * clip.w;
        gl_Position = clip;
      }`,
    fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }',
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  material.uniforms.color!.value.set(color);
  material.uniforms.step!.value.set((width * 2) / size.width, (width * 2) / size.height);
  return <mesh geometry={shellOf(geometry)} material={material} raycast={() => null} />;
}
