import type * as THREE from "three";
import { createSuitMaterial } from "../character/suitMaterial";
import { aerial } from "../render/atmo/air";
import { cloudShadow } from "../render/atmo/cloudShadow";
import { receiveAo } from "../render/post/receiveAo";
import { roofLight } from "./roofLight";

/**
 * Procedural micro-detail for machines, structures and steelwork, added to any MeshStandardMaterial: the roughness
 * varies over the surface (worn and polished patches), panel seams run every `panel` m on the model's own axes
 * (recessed and a little rougher), and a fine bump breaks up flat faces. Seams and bump fade out with distance, so far
 * away nothing shimmers. Metals reflect the sky a little more (envMapIntensity: the scene's own environment, dimmed
 * at night by DayNight), and nothing here touches emission, so displays stay readable and lamps do not bloom more.
 */
const VERT_HEAD = /* glsl */ `
varying vec3 vIndPos;
varying vec3 vIndNrm;
varying float vBaseHeight;`;
const VERT_BODY = /* glsl */ `
vBaseHeight = transformed.y;
vec4 indP = vec4(transformed, 1.0);
vec3 indN = objectNormal;
#ifdef USE_INSTANCING
indP = instanceMatrix * indP;
indN = mat3(instanceMatrix) * indN;
#endif
vIndPos = indP.xyz;
vIndNrm = indN * inversesqrt(max(dot(indN,indN), 1e-16));`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vIndPos;
varying vec3 vIndNrm;
varying float vBaseHeight;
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
  vec3 sx = dFdx(surfPos);
  vec3 sy = dFdy(surfPos);
  sx *= inversesqrt(max(dot(sx,sx), 1e-16));
  sy *= inversesqrt(max(dot(sy,sy), 1e-16));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  // At grazing angles a collapsed derivative can leave a zero bump vector.
  vec3 bumped = abs(det) * surfNorm - grad;
  float len2 = dot(bumped, bumped);
  return len2 > 1e-12 && len2 < 1e20 ? bumped * inversesqrt(len2) : surfNorm;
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
  float metal = smoothstep(0.26,0.78,metalnessFactor);
  float concrete = (1.0-metal)*smoothstep(0.68,0.9,roughnessFactor);
  float base = (1.0-smoothstep(-0.08,0.93,vBaseHeight+0.32*(n-0.5)))*(1.0-0.72*an.y);
  float dirt = base*(0.52+0.48*n);
  float panelTint = (indHash(vec3(floor(cell),2.3))-0.5)*0.12;
  float detail = indNear*(1.0-smoothstep(0.004,0.026,px*uIndPanel));
  float brush=0.0, pores=0.0;
  if(detail>0.0) {
    brush = (indNoise(vec3(indUv*vec2(2.4,92.0),3.0))-0.5)*metal*detail;
    pores = smoothstep(0.6,0.88,indNoise(vIndPos*36.0))*concrete*detail;
  }
  diffuseColor.rgb *= 1.0 + panelTint - 0.32*seam - 0.13*(n-0.5)*indNear + 0.14*brush - 0.34*pores;
  diffuseColor.rgb = mix(diffuseColor.rgb* (1.0-0.26*dirt),vec3(0.14,0.093,0.056),0.17*dirt);
  roughnessFactor = clamp(roughnessFactor*(0.78+0.44*n)+0.19*seam+0.23*dirt+0.16*brush
    -0.085*metal*(1.0-base)+0.1*pores,0.08,1.0);
  float edge=smoothstep(.065,.48,length(fwidth(vIndNrm)))*indNear;
  float grease=dirt*smoothstep(.39,.69,n)*(.19+.38*seam);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.01,.009),grease);
  diffuseColor.rgb+=vec3(.083,.076,.062)*edge;
  metalnessFactor=mix(metalnessFactor,.92,edge*.35);
  roughnessFactor=max(.08,roughnessFactor-.12*edge-.08*grease);
  float h = (indNoise(vIndPos*11.0)*0.45-seam*1.4)*indNear+0.1*brush-0.38*pores;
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
    aerial(s);
    receiveAo(s);
    cloudShadow(s);
    s.uniforms.uIndPanel = { value: panel };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>${VERT_HEAD}`)
      .replace("#include <project_vertex>", `#include <project_vertex>${VERT_BODY}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>${FRAG_HEAD}`)
      .replace("#include <lights_physical_fragment>", FRAG_BODY);
  };
  m.customProgramCacheKey = () => `${key()}-industrial3`;
  return m;
}

/** A machine's body: the suit material (baked colors, roughness, metalness, the builder's hue) with micro-detail. */
const paints = new Map<number, THREE.MeshStandardMaterial>();
export function machineMaterial(hue: number) {
  const tone = ((Math.round(hue) % 360) + 360) % 360;
  let material = paints.get(tone);
  if (!material) {
    material = applyIndustrial(createSuitMaterial(tone, false));
    paints.set(tone, material);
  }
  return material;
}

/** A body material of its own for one machine, in the paint of `like`, whose baked lights dim with `gain.value`. */
export function dimmable(like: THREE.Material | THREE.Material[]) {
  const tone = [...paints].find(([, m]) => m === like)?.[0] ?? 28;
  const gain = { value: 1 };
  return { material: applyIndustrial(createSuitMaterial(tone, false, gain)), gain };
}

let structure: THREE.MeshStandardMaterial | null = null;
/** Foundations, ramps and walls: the item material's look with larger panels. */
export function structureMaterial(): THREE.MeshStandardMaterial {
  structure ??= roofLight(applyIndustrial(createSuitMaterial(0, false), 2));
  return structure;
}
