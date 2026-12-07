import * as THREE from "three";

/**
 * Bioluminescent plants (mushrooms): vertex-colored solids whose `_glow`
 * attribute (baked in Blender) drives a slow, per-plant breathing emission that
 * the HDR bloom turns into soft halos. Shrinks away near the cover radius.
 */
export function createGlowMaterial(
  time: THREE.IUniform<number>,
  fade: THREE.IUniform<number>,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.uniforms.uFade = fade;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime, uFade;
        attribute float _glow;
        varying float vGlow;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        transformed *= 1.0 - smoothstep(uFade * 0.7, uFade, distance(ip.xz, cameraPosition.xz));
        float breath = 0.6 + 0.4 * sin(uTime * 1.2 + ip.x * 0.9 + ip.z * 1.7 + position.y * 9.0);
        vGlow = _glow * breath;`,
      );
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * vGlow * 5.0;`,
    );
  };
  m.customProgramCacheKey = () => "glow-plant-v1";
  return m;
}
