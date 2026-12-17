import * as THREE from 'three';

export type MaterialKind = 'frosting' | 'glossy' | 'ceramic' | 'sponge' | 'matte' | 'gold' | 'ribbon';

const recipes: Record<MaterialKind, THREE.MeshPhysicalMaterialParameters> = {
  frosting: { roughness: 0.58 },
  ribbon: { roughness: 0.58, side: THREE.DoubleSide },
  glossy: { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 },
  ceramic: { roughness: 0.26 },
  sponge: { roughness: 0.95 },
  matte: { roughness: 0.75 },
  gold: { roughness: 0.3, metalness: 0.5, emissive: '#ffae1f', emissiveIntensity: 0.28 },
};

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Shared toy-bakery materials. Pass 'vertex' to use per-vertex colors. */
export function material(kind: MaterialKind, color: string): THREE.MeshStandardMaterial {
  const key = `${kind}:${color}`;
  let m = cache.get(key);
  if (!m) {
    // Only glazes pay for the physical shader's clear coat.
    const Material = kind === 'glossy' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    m = new Material({
      ...recipes[kind],
      color: color === 'vertex' ? '#ffffff' : color,
      vertexColors: color === 'vertex',
    });
    cache.set(key, m);
  }
  return m;
}
