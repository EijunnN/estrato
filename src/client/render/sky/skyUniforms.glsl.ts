/** Uniform/varying declarations shared by the sky fragment shader. */
export const SKY_UNIFORMS_GLSL = /* glsl */ `
uniform vec3 uSunDir, uZenith, uHorizon, uGround, uSunColor;
uniform float uTime;
uniform float uNight; // 0 by day, 1 in the dark night
uniform vec3 uCloudLight; // what lights the clouds now (white by day, warm at dusk, dim blue at night)
uniform vec3 uGiantPos, uRingN, uMoonPos, uRedPos;
uniform float uGiantR, uMoonR, uRedR;
varying vec3 vDir;
`;
