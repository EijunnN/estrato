import type * as THREE from "three";
import { createSuitMaterial } from "../character/suitMaterial";

/**
 * Procedural micro-detail for machines, structures and steelwork, added to any MeshStandardMaterial: the roughness
 * varies over the surface (worn and polished patches), panel seams run every `panel` m on the model's own axes
 * (recessed and a little rougher), and a fine bump breaks up flat faces. Seams and bump fade out with distance, so far
 * away nothing shimmers. Metals reflect the sky a little more (envMapIntensity: the scene's own environment, dimmed
 * at night by DayNight), and nothing here touches emission, so displays stay readable and lamps do not bloom more.
 */
const VERT_HEAD = /* glsl */ `
varying vec3 vIndPos;
varying vec3 vIndNrm;`;
const VERT_BODY = /* glsl */ `
vec4 indP = vec4(transformed, 1.0);
vec3 indN = objectNormal;
#ifdef USE_INSTANCING
indP = instanceMatrix * indP;
indN = mat3(instanceMatrix) * indN;
#endif
vIndPos = indP.xyz;
vIndNrm = normalize(indN);`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vIndPos;
varying vec3 vIndNrm;
uniform float uIndPanel;
float indHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float indNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(indHash(i), indHash(i + vec3(1, 0, 0)), f.x), mix(indHash(i + vec3(0, 1, 0)), indHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(indHash(i + vec3(0, 0, 1)), indHash(i + vec3(1, 0, 1)), f.x), mix(indHash(i + vec3(0, 1, 1)), indHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
vec3 indBump(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}`;
const FRAG_BODY = /* glsl */ `
{
  float indNear = 1.0 - smoothstep(12.0, 55.0, length(vViewPosition));
  vec3 an = abs(vIndNrm);
  vec2 indUv = an.x > an.y && an.x > an.z ? vIndPos.zy : (an.y > an.z ? vIndPos.xz : vIndPos.xy);
  vec2 cell = indUv / uIndPanel;
  vec2 g = abs(fract(cell) - 0.5);
  float px = fwidth(cell.x) + fwidth(cell.y);
  float seam = (1.0 - smoothstep(0.0, 0.012 + px, 0.5 - max(g.x, g.y))) * indNear * (1.0 - smoothstep(0.04, 0.12, px));
  float n = indNoise(vIndPos * 1.3) * 0.6 + indNoise(vIndPos * 5.1) * 0.4;
  diffuseColor.rgb *= 1.0 - 0.3 * seam - 0.08 * (n - 0.5) * indNear;
  roughnessFactor = clamp(roughnessFactor * (0.78 + 0.44 * n) + 0.2 * seam, 0.05, 1.0);
  float h = (indNoise(vIndPos * 11.0) * 0.5 - seam * 1.4) * indNear;
  normal = indBump(-vViewPosition, normal, vec2(dFdx(h), dFdy(h)) * 0.5, faceDirection);
}
#include <lights_physical_fragment>`;

/** Add the micro-detail to `m` (keeping its own shader changes); `panel`: the seam spacing (m). */
export function applyIndustrial<T extends THREE.MeshStandardMaterial>(m: T, panel = 1.25): T {
  const before = m.onBeforeCompile.bind(m);
  const key = m.customProgramCacheKey.bind(m);
  m.envMapIntensity = 1.45;
  m.onBeforeCompile = (s, r) => {
    before(s, r);
    s.uniforms.uIndPanel = { value: panel };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>${VERT_HEAD}`)
      .replace("#include <project_vertex>", `#include <project_vertex>${VERT_BODY}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>${FRAG_HEAD}`)
      .replace("#include <lights_physical_fragment>", FRAG_BODY);
  };
  m.customProgramCacheKey = () => `${key()}-industrial1`;
  return m;
}

/** A machine's body: the suit material (baked colors, roughness, metalness, the builder's hue) with micro-detail. */
export const machineMaterial = (hue: number) => applyIndustrial(createSuitMaterial(hue, false));

let structure: THREE.MeshStandardMaterial | null = null;
/** Foundations, ramps and walls: the item material's look with larger panels. */
export function structureMaterial(): THREE.MeshStandardMaterial {
  structure ??= applyIndustrial(createSuitMaterial(0, false), 2);
  return structure;
}
