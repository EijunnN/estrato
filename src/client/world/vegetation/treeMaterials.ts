import * as THREE from "three";
import { GLSL_NOISE } from "../../render/glsl";

/** Bark: vertical fibrous streaks in object space. */
export function createBarkMaterial(color = "#56432f"): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBarkP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBarkP = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vBarkP;\n${GLSL_NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float a = atan(vBarkP.z, vBarkP.x);
        float streak = vnoise2(vec2(a * 6.0, vBarkP.y * 1.2)) * 0.6 + vnoise2(vec2(a * 18.0, vBarkP.y * 4.0)) * 0.4;
        diffuseColor.rgb *= 0.65 + 0.55 * streak;`,
      );
  };
  m.customProgramCacheKey = () => "bark-v1";
  return m;
}

/**
 * Foliage: vertex-colored lumps, per-instance tint, GPU wind (sway + flutter),
 * world-space color breakup and a touch of fake translucency.
 */
export function createFoliageMaterial(time: THREE.IUniform<number>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec3 vLeafW;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float hgt = max(position.y, 0.0) / 6.0;
        float sway = sin(uTime * 1.1 + ip.x * 0.21 + ip.z * 0.17) * 0.6 + sin(uTime * 2.3 + ip.z * 0.4) * 0.25;
        transformed.x += sway * 0.12 * hgt * hgt * 6.0;
        transformed.z += cos(uTime * 0.9 + ip.x * 0.3) * 0.06 * hgt * hgt * 6.0;
        transformed += normal * sin(uTime * 4.0 + position.x * 3.0 + position.z * 2.0 + ip.x) * 0.025;`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 lw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lw = instanceMatrix * lw;
        #endif
        vLeafW = (modelMatrix * lw).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLeafW;\n${GLSL_NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float ln = vnoise3(vLeafW * 1.7) * 0.6 + vnoise3(vLeafW * 5.0) * 0.4;
        diffuseColor.rgb *= 0.7 + 0.55 * ln;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.07;`,
      );
  };
  m.customProgramCacheKey = () => "foliage-v1";
  return m;
}
