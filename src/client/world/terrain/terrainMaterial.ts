import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { GLSL_NOISE } from "../../render/glsl";
import { depositUniform, GLSL_DEPOSITS } from "../deposits/depositMask";
import { GLSL_BIOME_PALETTE } from "./biomePalette";
import { GLSL_TERRAIN_MASKS } from "./masks";

export function createTerrainMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDeposits = depositUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aBiome;\nvarying vec4 vBiome;\nvarying vec3 vWPos;\nvarying vec3 vWNormal;",
      )
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvBiome = aBiome;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vBiome;
        varying vec3 vWPos;
        varying vec3 vWNormal;
        ${GLSL_NOISE}
        ${GLSL_BIOME_PALETTE}
        ${GLSL_TERRAIN_MASKS}
        ${GLSL_DEPOSITS}
        float tRough;
        vec3 tEmit;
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

          // Each surface in its biome's palette (meadow, arid, tundra, toxic), blended by the vertex weights.
          vec4 bw = vBiome / max(vBiome.x + vBiome.y + vBiome.z + vBiome.w, 0.001);
          float tone = smoothstep(0.3, 0.7, n1);
          vec3 grass = biomeGrass(bw, tone) * (0.85 + 0.3 * n2);
          vec3 dirt = biomeDirt(bw, n2) * (0.9 + 0.2 * n3);

          // Stratified rock — horizontal bands warped by noise.
          // Strata fade out with distance to avoid moiré.
          float bandFade = 1.0 - smoothstep(40.0, 140.0, length(vViewPosition));
          float bands = mix(0.5, sin(wp.y * 1.6 + fbm2(wp.xz * 0.05) * 6.0) * 0.5 + 0.5, bandFade);
          vec3 rock = biomeRock(bw, bands);
          rock = mix(rock, vec3(0.45, 0.25, 0.14), smoothstep(0.65, 0.9, fbm2(wp.xz * 0.02 + 40.0)) * 0.6 * (1.0 - bw.w));
          rock *= 0.8 + 0.35 * vnoise2(vec2(wp.x + wp.z, wp.y) * 1.7);

          vec3 sand = mix(vec3(0.62, 0.55, 0.40), vec3(0.74, 0.52, 0.32), bw.y) * (0.92 + 0.1 * n3);

          float apron;
          float g = grassMask(wp, up) * depositClear(wp.xz, apron);
          g *= 1.0 - bw.y * (0.9 - 0.6 * smoothstep(0.5, 0.8, n1)) - bw.w * 0.45; // sparse dry tufts, bare toxic soil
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

          // Tundra: snow on the flats of the high ground, frost speckles lower down. Toxic: glowing green veins.
          float snow = bw.z * smoothstep(3.0, 9.0, wp.y + (n1 - 0.5) * 6.0) * smoothstep(0.72, 0.9, up);
          snow = max(snow, bw.z * 0.45 * smoothstep(0.6, 0.85, n3) * smoothstep(0.8, 0.95, up));
          col = mix(col, vec3(0.86, 0.9, 0.96) * (0.93 + 0.07 * n3), snow);
          float vein = bw.w * (1.0 - smoothstep(0.012, 0.045, abs(fbm2(wp.xz * 0.11 + 13.0) - 0.5)));
          vein *= 1.0 - rockMask * 0.5;
          col = mix(col, vec3(0.32, 0.86, 0.14), vein * 0.85);
          tEmit = vec3(0.12, 0.5, 0.05) * vein * 0.7;

          diffuseColor.rgb = col;
          tRough = mix(mix(mix(0.95, 0.82, g), 0.78, rockMask), 0.55, snow);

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
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += tEmit;")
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
  mat.customProgramCacheKey = () => "terrain-v2";
  return mat;
}
