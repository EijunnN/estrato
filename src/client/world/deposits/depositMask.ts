import * as THREE from "three";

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
