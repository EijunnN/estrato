import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { GLSL_NOISE } from "../../render/glsl";
import { depositUniform, GLSL_DEPOSITS } from "../deposits/depositMask";
import { GLSL_TERRAIN_MASKS } from "./masks";

export function createTerrainMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDeposits = depositUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWPos;
        varying vec3 vWNormal;
        ${GLSL_NOISE}
        ${GLSL_TERRAIN_MASKS}
        ${GLSL_DEPOSITS}
        float tRough;
        vec3 tNormalPerturb;`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          vec3 wp = vWPos;
          vec3 wn = normalize(vWNormal);
          float up = wn.y;
          float n1 = fbm2(wp.xz * 0.08);
          float n2 = vnoise2(wp.xz * 0.9);
          float n3 = vnoise2(wp.xz * 4.0);

          // Grass: two tones + fine variation.
          vec3 grassA = vec3(0.16, 0.30, 0.07);
          vec3 grassB = vec3(0.32, 0.38, 0.10);
          vec3 grass = mix(grassA, grassB, smoothstep(0.3, 0.7, n1)) * (0.85 + 0.3 * n2);

          // Dirt / soil.
          vec3 dirt = mix(vec3(0.26, 0.18, 0.11), vec3(0.38, 0.28, 0.17), n2) * (0.9 + 0.2 * n3);

          // Stratified rock — horizontal bands warped by noise.
          // Strata fade out with distance to avoid moiré.
          float bandFade = 1.0 - smoothstep(40.0, 140.0, length(vViewPosition));
          float bands = mix(0.5, sin(wp.y * 1.6 + fbm2(wp.xz * 0.05) * 6.0) * 0.5 + 0.5, bandFade);
          vec3 rock = mix(vec3(0.27, 0.25, 0.23), vec3(0.42, 0.37, 0.31), bands);
          rock = mix(rock, vec3(0.45, 0.25, 0.14), smoothstep(0.65, 0.9, fbm2(wp.xz * 0.02 + 40.0)) * 0.6);
          rock *= 0.8 + 0.35 * vnoise2(vec2(wp.x + wp.z, wp.y) * 1.7);

          vec3 sand = vec3(0.62, 0.55, 0.40) * (0.92 + 0.1 * n3);

          float apron;
          float g = grassMask(wp, up) * depositClear(wp.xz, apron);
          float rockMask = 1.0 - smoothstep(0.66, 0.80, up);
          float sandMask = 1.0 - smoothstep(${(WORLD.SEA_LEVEL + 0.4).toFixed(2)}, ${(WORLD.SEA_LEVEL + 1.4).toFixed(2)}, wp.y);

          vec3 col = mix(dirt, grass, g);
          col = mix(col, sand, sandMask);
          col = mix(col, rock, rockMask);
          // Trampled gravel + rusty ore dust around deposits.
          vec3 gravel = mix(vec3(0.24, 0.20, 0.17), vec3(0.36, 0.22, 0.14), vnoise2(wp.xz * 2.3)) * (0.8 + 0.35 * n3);
          col = mix(col, gravel, apron * 0.9);

          // Cheap cavity darkening from large-scale noise.
          col *= 0.85 + 0.15 * smoothstep(0.2, 0.8, n1);

          diffuseColor.rgb = col;
          tRough = mix(mix(0.95, 0.82, g), 0.78, rockMask);

          // Micro normal perturbation from noise gradient (detail without textures).
          float e = 0.08;
          float hC = vnoise2(wp.xz * 3.0);
          float hX = vnoise2((wp.xz + vec2(e, 0.0)) * 3.0);
          float hZ = vnoise2((wp.xz + vec2(0.0, e)) * 3.0);
          float amp = mix(0.6, 1.8, rockMask);
          tNormalPerturb = vec3(-(hX - hC), 0.0, -(hZ - hC)) * amp;
        }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = tRough;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 pw = tNormalPerturb;
          // Convert world-space perturbation to view space and fade with distance.
          float fade = 1.0 - smoothstep(15.0, 60.0, length(vViewPosition));
          normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz * fade);
        }`,
      );
  };
  mat.customProgramCacheKey = () => "terrain-v1";
  return mat;
}
