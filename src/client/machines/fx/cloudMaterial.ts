import * as THREE from "three";

/**
 * Camera-facing soft discs for machine effects, one per instance: the instance
 * attributes carry the center and size (`aData`: x, y, z, size) and the color
 * with its opacity (`aTint`). Smoke blends normally under the scene's fog;
 * sparks add light in HDR (bloom picks them up) and ignore fog and tone mapping.
 */
export function createCloudMaterial(kind: "smoke" | "spark"): THREE.ShaderMaterial {
  const smoke = kind === "smoke";
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader: /* glsl */ `
      attribute vec4 aData;
      attribute vec4 aTint;
      varying vec2 vUv;
      varying vec4 vTint;
      #include <fog_pars_vertex>
      void main() {
        vUv = position.xy * 2.0;
        vTint = aTint;
        vec4 mvPosition = viewMatrix * vec4(aData.xyz, 1.0);
        mvPosition.xy += position.xy * aData.w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec4 vTint;
      #include <fog_pars_fragment>
      void main() {
        float r = length(vUv);
        if (r > 1.0 || vTint.a <= 0.0) discard;
        // pow() bases clamped: a negative one is NaN on D3D, which the bloom spreads into black blocks.
        ${
          smoke
            ? "float a = pow(max(1.0 - r * r, 0.0), 1.6); // a soft puff, densest at its heart"
            : "float a = pow(max(1.0 - r, 0.0), 2.2); // a hot point with a quick falloff"
        }
        gl_FragColor = vec4(max(vTint.rgb, vec3(0.0)), clamp(vTint.a * a, 0.0, 1.0));
        ${smoke ? "#include <fog_fragment>" : ""}
      }`,
    transparent: true,
    depthWrite: false,
    fog: smoke,
    toneMapped: smoke,
    blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
}
