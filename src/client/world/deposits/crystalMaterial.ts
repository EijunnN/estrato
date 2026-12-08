import * as THREE from "three";
import { GLSL_NOISE } from "../../render/glsl";
import type { RockUniforms } from "../rock/rockMaterial";

/**
 * Ferrite crystal material: dark iridescent metal with molten-orange inner veins
 * that glow toward the tips (HDR → bloom). Per-crystal depletion in the vertex shader.
 */
export function createCrystalMaterial(u: RockUniforms): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: "#2a2022",
    roughness: 0.3,
    metalness: 0.85,
    envMapIntensity: 0.3,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aRoot;
        attribute vec2 aCrystal; // x: 0 root..1 tip, y: depletion threshold
        uniform float uFill;
        varying vec3 vObjPos;
        varying float vTip;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        float grow = smoothstep(aCrystal.y - 0.12, aCrystal.y + 0.04, uFill);
        transformed = aRoot + (transformed - aRoot) * mix(0.0, 1.0, grow);
        vObjPos = position;
        vTip = aCrystal.x;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vObjPos;
        varying float vTip;
        uniform float uFlash, uHighlight, uTime, uFill;
        ${GLSL_NOISE}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float cn = fbm3(vObjPos * 6.0);
        diffuseColor.rgb = mix(vec3(0.08, 0.065, 0.07), vec3(0.26, 0.18, 0.16), cn);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vViewPosition);
          float ndv = abs(dot(V, normal));
          float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.5); // a negative base would be NaN
          // Thin-film-ish iridescence on the rim.
          vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + fres * 1.4 + cn));
          totalEmissiveRadiance += irid * fres * 0.12;
          // Inner molten veins, brighter toward the tip.
          float vein = 1.0 - abs(vnoise3(vObjPos * 24.0 + vec3(0.0, uTime * 0.3, 0.0)) * 2.0 - 1.0);
          vein = smoothstep(0.86, 0.98, vein);
          float pulse = 0.8 + 0.2 * sin(uTime * 2.6 + vObjPos.y * 6.0);
          vec3 molten = vec3(2.6, 0.95, 0.28);
          totalEmissiveRadiance += molten * (vein * 1.1 + pow(vTip, 4.0) * 0.6) * pulse * (0.4 + 0.6 * uFill) * (1.0 + 3.0 * uFlash);
          totalEmissiveRadiance += vec3(1.0, 0.8, 0.5) * fres * uHighlight * 0.8;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "crystal-v1";
  return mat;
}

/** Shadow-map material for crystals: same per-crystal depletion as the visible mesh. */
export function createCrystalDepthMaterial(u: RockUniforms): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFill = u.uFill;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aRoot;\nattribute vec2 aCrystal;\nuniform float uFill;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloat grow = smoothstep(aCrystal.y - 0.12, aCrystal.y + 0.04, uFill);\ntransformed = aRoot + (transformed - aRoot) * grow;",
      );
  };
  mat.customProgramCacheKey = () => "crystal-depth-v1";
  return mat;
}
