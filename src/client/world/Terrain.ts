import * as THREE from "three";
import { WORLD } from "../../shared/constants";
import { GLSL_NOISE } from "../render/glsl";
import { CHUNK_RES, SPACING } from "./Ground";
import { GLSL_DEPOSITS, depositUniform } from "./materials";

/** Shared terrain classification so grass and terrain shading agree. */
export const GLSL_TERRAIN_MASKS = /* glsl */ `
float grassMask(vec3 wp, float upness) {
  float slopeOk = smoothstep(0.80, 0.90, upness);
  float shoreOk = smoothstep(${(WORLD.SEA_LEVEL + 0.6).toFixed(2)}, ${(WORLD.SEA_LEVEL + 1.6).toFixed(2)}, wp.y);
  float patches = smoothstep(0.20, 0.34, fbm2(wp.xz * 0.035));
  return slopeOk * shoreOk * patches;
}
`;

/**
 * Builds one terrain chunk mesh at a given level of detail from a height
 * sampler. Adds a skirt (vertical strip below the edges) so seams between
 * chunks of different LOD never show cracks.
 */
export function buildChunkGeometry(
  cx: number,
  cz: number,
  res: number,
  sample: (ix: number, iz: number) => number,
): THREE.BufferGeometry {
  const step = CHUNK_RES / res; // grid vertices per quad
  const n = res + 1;
  const ix0 = cx * CHUNK_RES, iz0 = cz * CHUNK_RES;
  // Heights with a 1-vertex border for normals.
  const b = n + 2;
  const hs = new Float32Array(b * b);
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) hs[(j + 1) * b + (i + 1)] = sample(ix0 + i * step, iz0 + j * step);
  const H = (i: number, j: number) => hs[(j + 1) * b + (i + 1)]!;

  const skirtVerts = res * 4;
  const vcount = n * n + skirtVerts;
  const pos = new Float32Array(vcount * 3);
  const nor = new Float32Array(vcount * 3);
  const d = SPACING * step;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = (ix0 + i * step) * SPACING;
      pos[k + 1] = H(i, j);
      pos[k + 2] = (iz0 + j * step) * SPACING;
      const nx = -(H(i + 1, j) - H(i - 1, j)), ny = 2 * d, nz = -(H(i, j + 1) - H(i, j - 1));
      const l = Math.hypot(nx, ny, nz);
      nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const a = j * n + i, bb = (j + 1) * n + i, c = (j + 1) * n + i + 1, dd = j * n + i + 1;
      idx.push(a, bb, dd, bb, c, dd);
    }
  }
  // Skirt: walk the border ring, duplicate each vertex lower, stitch.
  const ring: number[] = [];
  for (let i = 0; i < res; i++) ring.push(i); // top edge (j=0)
  for (let j = 0; j < res; j++) ring.push(j * n + res); // right edge
  for (let i = res; i > 0; i--) ring.push(res * n + i); // bottom edge
  for (let j = res; j > 0; j--) ring.push(j * n); // left edge
  const drop = 1.5 + step * 0.8;
  const base = n * n;
  ring.forEach((v, r) => {
    const k = (base + r) * 3;
    pos[k] = pos[v * 3]!; pos[k + 1] = pos[v * 3 + 1]! - drop; pos[k + 2] = pos[v * 3 + 2]!;
    nor[k] = nor[v * 3]!; nor[k + 1] = nor[v * 3 + 1]!; nor[k + 2] = nor[v * 3 + 2]!;
  });
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r]!, bb = ring[(r + 1) % ring.length]!;
    const sa = base + r, sb = base + ((r + 1) % ring.length);
    idx.push(a, sa, bb, bb, sa, sb, a, bb, sa, bb, sb, sa); // both windings: skirt visible from any side
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setIndex(vcount > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  geo.computeBoundingSphere();
  return geo;
}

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
