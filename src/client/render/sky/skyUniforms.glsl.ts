/** Uniform/varying declarations shared by the sky fragment shader. */
export const SKY_UNIFORMS_GLSL = /* glsl */ `
uniform vec3 uSunDir, uZenith, uHorizon, uGround, uSunColor;
uniform float uTime;
uniform vec3 uGiantPos, uRingN, uMoonPos, uRedPos;
uniform float uGiantR, uMoonR, uRedR;
varying vec3 vDir;
`;
