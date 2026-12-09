import * as THREE from "three";
import type { ResourceNodeType } from "../../../shared/data/resources";
import { GLSL_NOISE } from "../../render/glsl";
import type { RockUniforms } from "../rock/rockMaterial";

/** Per kind: surface, albedo (GLSL), rim iridescence, inner light and highlight color. */
const LOOKS: Record<
  ResourceNodeType,
  { pbr: THREE.MeshStandardMaterialParameters; albedo: string; irid: string; highlight: string }
> = {
  ferrite: {
    pbr: { roughness: 0.3, metalness: 0.85, envMapIntensity: 0.3 },
    albedo: "mix(vec3(0.08, 0.065, 0.07), vec3(0.26, 0.18, 0.16), cn)",
    irid: "0.12",
    highlight: "vec3(1.0, 0.8, 0.5)",
  },
  coal: {
    pbr: { roughness: 0.14, metalness: 0.55, envMapIntensity: 0.6 },
    albedo: "mix(vec3(0.025, 0.027, 0.032), vec3(0.075, 0.08, 0.09), cn)",
    irid: "0.05",
    highlight: "vec3(0.55, 0.7, 1.0)",
  },
  copper: {
    // Malachite: banded deep and bright greens, a waxy mineral (not a metal).
    pbr: { roughness: 0.32, metalness: 0.08, envMapIntensity: 0.7 },
    albedo:
      "mix(vec3(0.012, 0.09, 0.06), vec3(0.08, 0.42, 0.28), smoothstep(-0.3, 0.9, sin(vObjPos.y * 46.0 + cn * 9.0)))",
    irid: "0.06",
    highlight: "vec3(0.45, 1.0, 0.8)",
  },
  titanium: {
    // Polished silver with a violet cast: very metallic, a cold, strong reflection.
    pbr: { roughness: 0.16, metalness: 1.0, envMapIntensity: 1.1 },
    albedo: "mix(vec3(0.42, 0.4, 0.52), vec3(0.78, 0.76, 0.9), cn)",
    irid: "0.18",
    highlight: "vec3(0.75, 0.65, 1.0)",
  },
  uranium: {
    // Pitchblende: near-black glassy prisms lit from inside by a radioactive green.
    pbr: { roughness: 0.22, metalness: 0.2, envMapIntensity: 0.6 },
    albedo: "mix(vec3(0.03, 0.06, 0.035), vec3(0.12, 0.3, 0.14), cn)",
    irid: "0.08",
    highlight: "vec3(0.45, 1.0, 0.5)",
  },
};

/**
 * Deposit crystal material. Ferrite: dark iridescent metal with molten-orange
 * inner veins that glow toward the tips (HDR → bloom). Coal: black glossy
 * anthracite, no glow, only a cool sheen on its edges. Copper: banded green
 * malachite with glints of native copper that flare when mined. Titanium:
 * silver-violet metal blades with a cold violet glow along the edges and tips. Uranium:
 * dark glassy prisms glowing green from inside. Per-crystal
 * depletion in the vertex shader.
 */
export function createCrystalMaterial(u: RockUniforms, kind: ResourceNodeType = "ferrite"): THREE.MeshStandardMaterial {
  const look = LOOKS[kind];
  const glow = {
    ferrite: FERRITE_VEINS,
    coal: COAL_SHEEN,
    copper: COPPER_GLINTS,
    titanium: TITANIUM_FROST,
    uranium: URANIUM_GLOW,
  }[kind];
  const mat = new THREE.MeshStandardMaterial({ color: "#2a2022", ...look.pbr });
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
        diffuseColor.rgb = ${look.albedo};`,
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
          totalEmissiveRadiance += irid * fres * ${look.irid};
          ${glow}
          totalEmissiveRadiance += ${look.highlight} * fres * uHighlight * 0.8;
        }`,
      );
  };
  mat.customProgramCacheKey = () => `crystal-v3-${kind}`;
  return mat;
}

/** Inner molten veins, brighter toward the tip. */
const FERRITE_VEINS = /* glsl */ `
          float vein = 1.0 - abs(vnoise3(vObjPos * 24.0 + vec3(0.0, uTime * 0.3, 0.0)) * 2.0 - 1.0);
          vein = smoothstep(0.86, 0.98, vein);
          float pulse = 0.8 + 0.2 * sin(uTime * 2.6 + vObjPos.y * 6.0);
          vec3 molten = vec3(2.6, 0.95, 0.28);
          totalEmissiveRadiance += molten * (vein * 1.1 + pow(vTip, 4.0) * 0.6) * pulse * (0.4 + 0.6 * uFill) * (1.0 + 3.0 * uFlash);`;

/** Anthracite: a faint cold glint on the facets' edges, a little brighter when mined. */
const COAL_SHEEN = /* glsl */ `
          totalEmissiveRadiance += vec3(0.55, 0.62, 0.75) * fres * 0.06 * (1.0 + 4.0 * uFlash);`;

/** Malachite: native-copper specks that catch the light, a soft green glow at the tips. */
const COPPER_GLINTS = /* glsl */ `
          float speck = smoothstep(0.82, 0.9, vnoise3(vObjPos * 38.0));
          float twinkle = 0.7 + 0.3 * sin(uTime * 3.1 + vObjPos.x * 29.0 + vObjPos.z * 17.0);
          totalEmissiveRadiance += vec3(1.9, 0.75, 0.3) * speck * twinkle * (0.25 + 0.75 * uFill) * (1.0 + 3.0 * uFlash);
          totalEmissiveRadiance += vec3(0.1, 0.75, 0.48) * pow(vTip, 5.0) * 0.35 * (0.4 + 0.6 * uFill);`;

/** Titanium: a cold violet light on the blade edges, stronger at the tips, flaring when mined. */
const TITANIUM_FROST = /* glsl */ `
          float edge = pow(fres, 1.5);
          float shimmer = 0.75 + 0.25 * sin(uTime * 1.7 + vObjPos.y * 11.0);
          totalEmissiveRadiance += vec3(0.62, 0.5, 1.4) * (edge * 0.35 + pow(vTip, 6.0) * 0.5) * shimmer * (0.4 + 0.6 * uFill) * (1.0 + 3.0 * uFlash);`;

/** Uranium: a sickly green glow from inside, strongest at the tips, breathing slowly and flaring when mined. */
const URANIUM_GLOW = /* glsl */ `
          float breath = 0.75 + 0.25 * sin(uTime * 1.3 + vObjPos.x * 5.0);
          float core = 0.35 + 0.65 * pow(vTip, 2.0);
          totalEmissiveRadiance += vec3(0.36, 2.2, 0.42) * core * breath * (0.3 + 0.7 * uFill) * (1.0 + 3.0 * uFlash);`;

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
