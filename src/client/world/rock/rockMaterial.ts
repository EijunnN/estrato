import * as THREE from "three";
import { aerial } from "../../render/atmo/air";
import { cloudShadow } from "../../render/atmo/cloudShadow";
import { GLSL_NOISE } from "../../render/glsl";

export interface RockMaterialOptions {
  base: THREE.Color;
  /** 0..1 amount of glowing ore veins on the rock surface. */
  veins: number;
  veinColor?: THREE.Color;
  /** Vertex colors already hold full albedo (moss, lichen, strata baked in Blender): skip the procedural lichen. */
  baked?: boolean;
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
    aerial(shader);
    cloudShadow(shader);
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
          #ifdef BAKED_ALBEDO
            diffuseColor.rgb *= 0.86 + 0.24 * n; // gentle breakup only: the bake carries the look
          #else
            diffuseColor.rgb *= 0.72 + 0.38 * n + 0.12 * strata;
            // Lichen/dust on top faces.
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.30), smoothstep(0.55, 0.9, normalize(vObjPos).y) * smoothstep(0.45, 0.7, n) * 0.5);
          #endif
          // Ore veins: thin ridged noise lines.
          float v = 1.0 - abs(fbm3(op * 3.4 + 3.0) * 2.0 - 1.0);
          rVein = smoothstep(0.93, 0.985, v) * uVeins;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.09, 0.05), rVein);
        }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.35, rVein);")
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          float pulse = 0.75 + 0.25 * sin(uTime * 2.0 + vObjPos.x * 3.0);
          totalEmissiveRadiance += uVeinColor * rVein * (0.6 + 2.5 * uFlash) * pulse * (0.25 + 0.75 * uFill);
          float rim = pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += vec3(1.0, 0.75, 0.45) * rim * uHighlight * 0.35;
          totalEmissiveRadiance += vec3(1.0, 0.55, 0.25) * uFlash * 0.12;
        }`,
      );
  };
  if (opts.baked) mat.defines = { BAKED_ALBEDO: "" };
  mat.customProgramCacheKey = () => `rock-v1-${opts.baked ? "baked" : "proc"}`;
  return mat;
}

export { createCrystalDepthMaterial, createCrystalMaterial } from "../deposits/crystalMaterial";
export { depositUniform, GLSL_DEPOSITS, MAX_DEPOSITS } from "../deposits/depositMask";
