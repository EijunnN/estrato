import * as THREE from "three";

/**
 * One material for the whole suit. The Blender export carries per-vertex color
 * (with baked AO) plus `_tint` (how much of the player's suit color to apply),
 * `_glow` (emission), `_rough` and `_metal`, so armor, rubber, steel and lights
 * render in a single draw per part.
 *
 * `firstPerson` compresses depth into the nearest 5% of the range so the arms
 * never clip into the world (same trick as the held tool).
 */
export function createSuitMaterial(
  hue: number,
  firstPerson: boolean,
  /** Scales the baked emission (1: as authored). A machine that can go dark passes its own (PlantFx). */
  gain: { value: number } = { value: 1 },
): THREE.MeshStandardMaterial {
  const h = hue / 360;
  const suit = new THREE.Color().setHSL(h, 0.62, 0.5);
  const glow = new THREE.Color().setHSL(h, 0.95, 0.56);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSuit = { value: suit };
    s.uniforms.uSuitGlow = { value: glow };
    s.uniforms.uGlowGain = gain;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float _tint, _glow, _rough, _metal;
        varying float vTint, vGlow, vRough, vMetal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTint = _tint; vGlow = _glow; vRough = _rough; vMetal = _metal;`,
      );
    if (firstPerson)
      s.vertexShader = s.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.05 - 0.95 * gl_Position.w;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uSuit, uSuitGlow;
        uniform float uGlowGain;
        varying float vTint, vGlow, vRough, vMetal;`,
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), uSuit, vTint);",
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = vRough;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = vMetal;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vColor.rgb, uSuitGlow, vTint) * vGlow * 2.6 * uGlowGain;",
      );
  };
  m.customProgramCacheKey = () => `suit-v2-${firstPerson}`;
  return m;
}
