import * as THREE from "three";

/**
 * One direction of a separable 9-tap Gaussian (five bilinear fetches: the
 * linear-sampling trick), run horizontally then vertically between the
 * backdrop's quarter-resolution targets. Samples are capped so a sun disk in
 * half float spreads into a glow instead of a blown-out block.
 */
export function createBlurMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, uStep: { value: new THREE.Vector2() } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D tMap;
      uniform vec2 uStep;
      varying vec2 vUv;
      vec3 tap(vec2 o) { return min(texture2D(tMap, vUv + o).rgb, vec3(24.0)); }
      void main() {
        vec2 o1 = uStep * 1.3846153846;
        vec2 o2 = uStep * 3.2307692308;
        vec3 c = tap(vec2(0.0)) * 0.2270270270;
        c += (tap(o1) + tap(-o1)) * 0.3162162162;
        c += (tap(o2) + tap(-o2)) * 0.0702702703;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}
