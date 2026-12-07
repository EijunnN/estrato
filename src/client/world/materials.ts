import * as THREE from "three";
import { GLSL_NOISE } from "../render/glsl";

export interface RockMaterialOptions {
  base: THREE.Color;
  /** 0..1 amount of glowing ore veins on the rock surface. */
  veins: number;
  veinColor?: THREE.Color;
}

export interface RockUniforms {
  uFlash: THREE.IUniform<number>;
  uHighlight: THREE.IUniform<number>;
  uFill: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

/**
 * Stone with object-space procedural detail: strata, color breakup, micro-normal,
 * optional emissive ore veins. Works with InstancedMesh.
 */
export function createRockMaterial(opts: RockMaterialOptions, uniforms?: RockUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: opts.base, roughness: 0.88, metalness: 0.0, vertexColors: true });
  const u: RockUniforms = uniforms ?? {
    uFlash: { value: 0 },
    uHighlight: { value: 0 },
    uFill: { value: 1 },
    uTime: { value: 0 },
  };
  const veinColor = opts.veinColor ?? new THREE.Color("#ff6a1f");
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, { uVeinColor: { value: veinColor }, uVeins: { value: opts.veins } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObjPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vObjPos;
        uniform float uFlash, uHighlight, uFill, uTime, uVeins;
        uniform vec3 uVeinColor;
        float rVein;
        ${GLSL_NOISE}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          vec3 op = vObjPos;
          float n = fbm3(op * 2.2);
          float strata = sin(op.y * 14.0 + n * 5.0) * 0.5 + 0.5;
          diffuseColor.rgb *= 0.72 + 0.38 * n + 0.12 * strata;
          // Lichen/dust on top faces.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.30), smoothstep(0.55, 0.9, normalize(vObjPos).y) * smoothstep(0.45, 0.7, n) * 0.5);
          // Ore veins: thin ridged noise lines.
          float v = 1.0 - abs(fbm3(op * 3.4 + 3.0) * 2.0 - 1.0);
          rVein = smoothstep(0.93, 0.985, v) * uVeins;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.09, 0.05), rVein);
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(roughness, 0.35, rVein);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          float pulse = 0.75 + 0.25 * sin(uTime * 2.0 + vObjPos.x * 3.0);
          totalEmissiveRadiance += uVeinColor * rVein * (0.6 + 2.5 * uFlash) * pulse * (0.25 + 0.75 * uFill);
          float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
          totalEmissiveRadiance += vec3(1.0, 0.75, 0.45) * rim * uHighlight * 0.35;
          totalEmissiveRadiance += vec3(1.0, 0.55, 0.25) * uFlash * 0.12;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "rock-v1";
  return mat;
}

/**
 * Ferrite crystal material: dark iridescent metal with molten-orange inner veins
 * that glow toward the tips (HDR → bloom). Per-crystal depletion in the vertex shader.
 */
export function createCrystalMaterial(u: RockUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: "#2a2022", roughness: 0.3, metalness: 0.85, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aRoot;
        attribute vec2 aCrystal; // x: 0 root..1 tip, y: depletion threshold
        uniform float uFill;
        varying vec3 vObjPos;
        varying float vTip;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        float grow = smoothstep(aCrystal.y - 0.12, aCrystal.y + 0.04, uFill);
        transformed = aRoot + (transformed - aRoot) * mix(0.0, 1.0, grow);
        vObjPos = position;
        vTip = aCrystal.x;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vObjPos;
        varying float vTip;
        uniform float uFlash, uHighlight, uTime, uFill;
        ${GLSL_NOISE}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float cn = fbm3(vObjPos * 6.0);
        diffuseColor.rgb = mix(vec3(0.08, 0.065, 0.07), vec3(0.26, 0.18, 0.16), cn);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vViewPosition);
          float ndv = abs(dot(V, normal));
          float fres = pow(1.0 - ndv, 2.5);
          // Thin-film-ish iridescence on the rim.
          vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + fres * 1.4 + cn));
          totalEmissiveRadiance += irid * fres * 0.12;
          // Inner molten veins, brighter toward the tip.
          float vein = 1.0 - abs(vnoise3(vObjPos * 24.0 + vec3(0.0, uTime * 0.3, 0.0)) * 2.0 - 1.0);
          vein = smoothstep(0.86, 0.98, vein);
          float pulse = 0.8 + 0.2 * sin(uTime * 2.6 + vObjPos.y * 6.0);
          vec3 molten = vec3(2.6, 0.95, 0.28);
          totalEmissiveRadiance += molten * (vein * 1.1 + pow(vTip, 4.0) * 0.6) * pulse * (0.4 + 0.6 * uFill) * (1.0 + 3.0 * uFlash);
          totalEmissiveRadiance += vec3(1.0, 0.8, 0.5) * fres * uHighlight * 0.8;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "crystal-v1";
  return mat;
}

/** Shadow-map material for crystals: same per-crystal depletion as the visible mesh. */
export function createCrystalDepthMaterial(u: RockUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFill = u.uFill;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRoot;\nattribute vec2 aCrystal;\nuniform float uFill;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloat grow = smoothstep(aCrystal.y - 0.12, aCrystal.y + 0.04, uFill);\ntransformed = aRoot + (transformed - aRoot) * grow;",
      );
  };
  mat.customProgramCacheKey = () => "crystal-depth-v1";
  return mat;
}

/**
 * Nearby resource deposits shared by terrain + grass shaders: vec4(x, z, radius, y).
 * Updated by the game as the player moves.
 */
export const MAX_DEPOSITS = 16;
export const depositUniform = {
  value: Array.from({ length: MAX_DEPOSITS }, () => new THREE.Vector4(1e6, 1e6, 0, 0)),
};

export const GLSL_DEPOSITS = /* glsl */ `
uniform vec4 uDeposits[${MAX_DEPOSITS}];
/** 0 on/near a deposit crust, 1 away from it. Also returns ring factor (gravel apron). */
float depositClear(vec2 p, out float apron) {
  float clear = 1.0;
  apron = 0.0;
  for (int i = 0; i < ${MAX_DEPOSITS}; i++) {
    vec4 d = uDeposits[i];
    float dist = length(p - d.xy) - d.z;
    clear = min(clear, smoothstep(0.1, 1.6, dist));
    apron = max(apron, 1.0 - smoothstep(0.5, 3.2, dist));
  }
  return clear;
}
`;
