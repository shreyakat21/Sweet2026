import * as THREE from 'three';

/** Unit quad standing on y = 0. */
export const standingQuad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

/** Turns a quad to the camera while keeping it upright. Expects `size`. */
export const uprightVertex = /* glsl */ `
  uniform vec2 size;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 base = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float s = length(modelMatrix[1].xyz);
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vec3 world = base.xyz + right * position.x * size.x * s + vec3(0.0, position.y * size.y * s, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;

export const noise2 = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;
