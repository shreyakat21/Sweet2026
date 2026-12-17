import * as THREE from 'three';

export const CLOTH = { w: 0.98, h: 0.49 };

/** Shared by every flag so they all wave in the same breeze. */
export const breeze = { value: 0 };

/** Cloth attached along x = 0, with a small swallowtail cut into the loose end. */
export const clothGeometry = (() => {
  const geo = new THREE.PlaneGeometry(CLOTH.w, CLOTH.h, 28, 8).translate(CLOTH.w / 2, 0, 0);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getX(i) / CLOTH.w;
    const mid = 1 - Math.abs(pos.getY(i)) / (CLOTH.h / 2);
    const x = pos.getX(i) - Math.max(0, t - 0.6) * 0.22 * mid;
    pos.setX(i, x);
    uv.setX(i, x / CLOTH.w);
  }
  return geo;
})();

/** Cloth that ripples in the vertex shader, stronger toward the loose end. */
export function clothMaterial(map: THREE.Texture, phase: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map, roughness: 0.85, side: THREE.DoubleSide,
    // A little self-light keeps the writing readable in shadow.
    emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = breeze;
    shader.uniforms.phase = { value: phase };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float breeze;\nuniform float phase;')
      .replace('#include <beginnormal_vertex>', `
        float reach = position.x / ${CLOTH.w.toFixed(2)};
        float swing = position.x * 7.5 - breeze * 3.4 + phase + position.y * 1.5;
        float amp = 0.05 * reach;
        vec3 objectNormal = normalize(vec3(-amp * 7.5 * cos(swing), 0.0, 1.0));`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        transformed.z += amp * sin(swing);
        transformed.y += 0.014 * reach * sin(swing * 0.8 + 1.0) - 0.02 * reach * reach;`);
  };
  material.customProgramCacheKey = () => 'flag-cloth';
  return material;
}
