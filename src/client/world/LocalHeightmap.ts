import * as THREE from "three";
import { SPACING, type Ground } from "./Ground";

/** Vertices per side; covers (N-1) * 1.33 m ≈ 170 m centered on the camera. */
const N = 129;
const RECENTER = 16; // grid cells the camera may drift before refilling

/**
 * Float heightmap texture of the ground around the camera, sampled on the GPU
 * with the exact terrain triangulation. Used by grass (placement) and water
 * (depth, shore foam). Refilled from already-built chunk data, so it's cheap.
 */
export class LocalHeightmap {
  readonly data = new Float32Array(N * N);
  readonly texture: THREE.DataTexture;
  readonly uniforms = {
    uHeight: { value: null as unknown as THREE.DataTexture },
    uHMOrigin: { value: new THREE.Vector2(1e9, 1e9) }, // world xz of texel (0,0)
    uHMSpacing: { value: SPACING },
    uHMVerts: { value: N },
  };
  private ox = NaN;
  private oz = NaN;

  constructor(private readonly ground: Ground) {
    this.texture = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.FloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.uniforms.uHeight.value = this.texture;
  }

  /** Recenter if the camera drifted; returns true when refilled. */
  update(x: number, z: number, force = false): boolean {
    const cix = Math.floor(x / SPACING), ciz = Math.floor(z / SPACING);
    if (!force && Math.abs(cix - (this.ox + (N >> 1))) < RECENTER && Math.abs(ciz - (this.oz + (N >> 1))) < RECENTER) return false;
    this.ox = cix - (N >> 1);
    this.oz = ciz - (N >> 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.data[j * N + i] = this.ground.at(this.ox + i, this.oz + j);
    this.texture.needsUpdate = true;
    this.uniforms.uHMOrigin.value.set(this.ox * SPACING, this.oz * SPACING);
    return true;
  }
}

/** GLSL: exact terrain height from the local heightmap (requires the uniforms above). */
export const GLSL_HEIGHTMAP = /* glsl */ `
uniform sampler2D uHeight;
uniform vec2 uHMOrigin;
uniform float uHMSpacing, uHMVerts;
float hAt(ivec2 c) {
  int n = int(uHMVerts) - 1;
  c = clamp(c, ivec2(0), ivec2(n));
  return texelFetch(uHeight, c, 0).r;
}
float terrainHeight(vec2 p) {
  vec2 g = (p - uHMOrigin) / uHMSpacing;
  ivec2 i = ivec2(floor(g));
  vec2 f = g - floor(g);
  float ha = hAt(i), hb = hAt(i + ivec2(0, 1)), hc = hAt(i + ivec2(1, 1)), hd = hAt(i + ivec2(1, 0));
  if (f.x + f.y <= 1.0) return ha + (hd - ha) * f.x + (hb - ha) * f.y;
  return hc + (hb - hc) * (1.0 - f.x) + (hd - hc) * (1.0 - f.y);
}
`;
