/**
 * GLSL: the ground's colors in each biome, blended by weights `w` (meadow, arid, tundra, toxic): meadow greens and
 * brown soil; ochre and terracotta badlands with straw-dry grass and reddish strata; slate tundra with cold moss and
 * blue-grey rock; corroded, near-black toxic soil with sickly olive growth.
 */
export const GLSL_BIOME_PALETTE = /* glsl */ `
vec3 biomeGrass(vec4 w, float t) {
  return mix(vec3(0.16, 0.30, 0.07), vec3(0.32, 0.38, 0.10), t) * w.x
    + mix(vec3(0.46, 0.38, 0.17), vec3(0.62, 0.50, 0.25), t) * w.y
    + mix(vec3(0.17, 0.24, 0.18), vec3(0.28, 0.33, 0.26), t) * w.z
    + mix(vec3(0.13, 0.15, 0.06), vec3(0.22, 0.23, 0.07), t) * w.w;
}
vec3 biomeDirt(vec4 w, float t) {
  return mix(vec3(0.26, 0.18, 0.11), vec3(0.38, 0.28, 0.17), t) * w.x
    + mix(vec3(0.58, 0.32, 0.16), vec3(0.74, 0.50, 0.28), t) * w.y
    + mix(vec3(0.24, 0.26, 0.29), vec3(0.36, 0.38, 0.41), t) * w.z
    + mix(vec3(0.09, 0.08, 0.07), vec3(0.17, 0.14, 0.11), t) * w.w;
}
vec3 biomeRock(vec4 w, float t) {
  return mix(vec3(0.27, 0.25, 0.23), vec3(0.42, 0.37, 0.31), t) * w.x
    + mix(vec3(0.46, 0.22, 0.13), vec3(0.74, 0.46, 0.30), t) * w.y
    + mix(vec3(0.26, 0.28, 0.31), vec3(0.44, 0.46, 0.50), t) * w.z
    + mix(vec3(0.13, 0.12, 0.11), vec3(0.26, 0.24, 0.20), t) * w.w;
}
`;
