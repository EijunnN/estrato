import { WORLD } from "../../../shared/data/constants";

/** Shared terrain classification so grass and terrain shading agree. */
export const GLSL_TERRAIN_MASKS = /* glsl */ `
float grassMask(vec3 wp, float upness) {
  float slopeOk = smoothstep(0.80, 0.90, upness);
  float shoreOk = smoothstep(${(WORLD.SEA_LEVEL + 0.6).toFixed(2)}, ${(WORLD.SEA_LEVEL + 1.6).toFixed(2)}, wp.y);
  float patches = smoothstep(0.20, 0.34, fbm2(wp.xz * 0.035));
  return slopeOk * shoreOk * patches;
}
`;
