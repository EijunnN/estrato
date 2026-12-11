/**
 * GLSL: the ground's colors in each biome, blended by weights `w` (meadow, arid, tundra, toxic): meadow greens and
 * brown soil; ochre and terracotta badlands with straw-dry grass and reddish strata; slate tundra with cold moss and
 * blue-grey rock; corroded, near-black toxic soil with violet growth.
 */
export const GLSL_BIOME_PALETTE = /* glsl */ `
vec3 biomeGrass(vec4 w, float t) {
  return mix(vec3(0.045, 0.155, 0.115), vec3(0.22, 0.35, 0.105), t) * w.x
    + mix(vec3(0.46, 0.38, 0.17), vec3(0.62, 0.50, 0.25), t) * w.y
    + mix(vec3(0.17, 0.24, 0.18), vec3(0.28, 0.33, 0.26), t) * w.z
    + mix(vec3(0.07, 0.035, 0.10), vec3(0.135, 0.09, 0.14), t) * w.w;
}
vec3 biomeDirt(vec4 w, float t) {
  return mix(vec3(0.085, 0.046, 0.029), vec3(0.25, 0.16, 0.085), t) * w.x
    + mix(vec3(0.39, 0.115, 0.052), vec3(0.76, 0.39, 0.16), t) * w.y
    + mix(vec3(0.24, 0.26, 0.29), vec3(0.36, 0.38, 0.41), t) * w.z
    + mix(vec3(0.032, 0.018, 0.052), vec3(0.125, 0.064, 0.15), t) * w.w;
}
vec3 biomeRock(vec4 w, float t) {
  return mix(vec3(0.27, 0.25, 0.23), vec3(0.42, 0.37, 0.31), t) * w.x
    + mix(vec3(0.46, 0.22, 0.13), vec3(0.74, 0.46, 0.30), t) * w.y
    + mix(vec3(0.046, 0.078, 0.135), vec3(0.23, 0.29, 0.38), t) * w.z
    + mix(vec3(0.052, 0.033, 0.078), vec3(0.15, 0.115, 0.20), t) * w.w;
}
`;
