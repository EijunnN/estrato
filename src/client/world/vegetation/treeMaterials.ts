import * as THREE from "three";
import { aerial } from "../../render/atmo/air";
import { cloudShadow } from "../../render/atmo/cloudShadow";
import { GLSL_NOISE } from "../../render/glsl";

/** Bark: vertical fibrous streaks in object space (vertex colors carry baked tones/AO when present). */
export function createBarkMaterial(color = "#56432f", vertexColors = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, vertexColors });
  m.onBeforeCompile = (s) => {
    aerial(s);
    cloudShadow(s);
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
  m.customProgramCacheKey = () => `bark-v1-${vertexColors}`;
  return m;
}

const LEAF_CUTOFF = 0.42;

export interface FoliageOptions {
  /** Height (m) at which wind reaches full strength: ~6 for trees, ~1.5 for ground plants. */
  windHeight?: number;
  /** Instances shrink away between 70% and 100% of this distance from the camera. */
  fade?: THREE.IUniform<number>;
}

/**
 * Foliage: alpha-cut leaf cards from the atlas, vertex-colored (tint + baked AO),
 * per-instance tint, GPU wind (sway + flutter), world-space color breakup and a
 * touch of fake translucency. Cards are two-sided but keep the canopy's rounded
 * normals on both faces, so a crown shades as one soft volume.
 */
export function createFoliageMaterial(
  time: THREE.IUniform<number>,
  atlas: THREE.Texture,
  { windHeight = 6, fade }: FoliageOptions = {},
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: atlas,
    alphaTest: LEAF_CUTOFF,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.82,
  });
  m.onBeforeCompile = (s) => {
    aerial(s);
    cloudShadow(s);
    s.uniforms.uTime = time;
    s.uniforms.uFade = fade ?? { value: 1e9 };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime, uFade;\nvarying vec3 vLeafW;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float hgt = max(position.y, 0.0) / ${windHeight.toFixed(2)};
        float sway = sin(uTime * 1.1 + ip.x * 0.21 + ip.z * 0.17) * 0.6 + sin(uTime * 2.3 + ip.z * 0.4) * 0.25;
        transformed.x += sway * 0.12 * hgt * hgt * 6.0;
        transformed.z += cos(uTime * 0.9 + ip.x * 0.3) * 0.06 * hgt * hgt * 6.0;
        transformed += normal * sin(uTime * 4.0 + position.x * 3.0 + position.z * 2.0 + ip.x) * 0.025;
        transformed *= 1.0 - smoothstep(uFade * 0.7, uFade, distance(ip.xz, cameraPosition.xz));`,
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
      .replace("#include <common>", `#include <common>\nvarying vec3 vLeafW;\nuniform vec3 uSolar;\n${GLSL_NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float ln = vnoise3(vLeafW * 1.7) * 0.6 + vnoise3(vLeafW * 5.0) * 0.4;
        diffuseColor.rgb *= 0.7 + 0.55 * ln;`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        normal *= faceDirection; // undo the back-face flip`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        // Leaves are matte: sky reflections on cards seen from behind read as white paper.
        reflectedLight.indirectSpecular = vec3(0.0);
        reflectedLight.directSpecular *= 0.25;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float back=clamp(dot(normalize(vLeafW-cameraPosition),uSolar),0.,1.);
        float through=back*back*back*smoothstep(0.,.17,uSolar.y);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.42,1.13,.47)*through*vCloud;`,
      );
  };
  m.customProgramCacheKey = () => `foliage-v3-${windHeight}`;
  return m;
}

/** Shadow pass for leaf cards: same cutout, so crowns cast leafy shadows. */
export function createLeafShadowMaterial(atlas: THREE.Texture): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: LEAF_CUTOFF });
}
