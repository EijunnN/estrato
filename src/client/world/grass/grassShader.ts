import type * as THREE from "three";
import { GLSL_NOISE } from "../../render/glsl";
import { GLSL_FLOORS } from "../../structures/floorMask";
import { GLSL_DEPOSITS } from "../deposits/depositMask";
import { GLSL_HEIGHTMAP } from "../streaming/LocalHeightmap";
import { GLSL_TERRAIN_MASKS } from "../terrain/masks";

/**
 * Patch MeshStandardMaterial into the GPU grass shader: toroidal wrap around
 * the camera, height/slope from the local heightmap, terrain + deposit masks,
 * wind and player push in the vertex stage; root→tip color, AO and fake
 * translucency in the fragment stage.
 */
export function patchGrassShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
        attribute vec4 aOffset;
        uniform float uRadius, uTime;
        uniform vec2 uCenter;
        uniform vec3 uPlayers[8];
        varying float vBladeT;
        varying float vRand;
        varying vec3 vWPosG;
        varying vec4 vBiomeG;
        uniform sampler2D uBiome;
        uniform float uBiomeSize;
        ${GLSL_NOISE}
        ${GLSL_TERRAIN_MASKS}
        ${GLSL_DEPOSITS}
        ${GLSL_FLOORS}
        ${GLSL_HEIGHTMAP}
`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      /* glsl */ `
        // Toroidal wrap around the camera.
        float side = uRadius * 2.0;
        vec2 rel = mod(aOffset.xy - uCenter + uRadius, side) - uRadius;
        vec2 base = uCenter + rel;
        float dist = length(rel);
        float h0 = terrainHeight(base);
        float e = uHMSpacing;
        float hx = terrainHeight(base + vec2(e, 0.0)) - terrainHeight(base - vec2(e, 0.0));
        float hz = terrainHeight(base + vec2(0.0, e)) - terrainHeight(base - vec2(0.0, e));
        vec3 tn = normalize(vec3(-hx, 2.0 * e, -hz));
        float apron;
        float mask = grassMask(vec3(base.x, h0, base.y), tn.y) * depositClear(base, apron) * (1.0 - apron * 0.7) * floorClear(base, h0);
        float fade = 1.0 - smoothstep(uRadius * 0.6, uRadius, dist);
        // Biomes (LocalHeightmap): dry tufts in the badlands, short cold grass on the tundra, thin and stunted on toxic soil.
        vec4 bw = texture2D(uBiome, (base - uHMOrigin) / uBiomeSize);
        bw /= max(bw.x + bw.y + bw.z + bw.w, 0.001);
        vBiomeG = bw;
        float tufts = mix(1.0, step(0.6, vnoise2(base * 0.33)) * 0.8, bw.y);
        float biomeH = tufts * (1.0 - bw.z * 0.35) * (1.0 - bw.w * 0.45);
        float bladeH = (0.22 + 0.4 * aOffset.w) * mask * fade * (0.7 + 0.6 * vnoise2(base * 0.15)) * biomeH;
        vBladeT = uv.y;
        vRand = aOffset.w;

        float c = cos(aOffset.z), s = sin(aOffset.z);
        vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + vec3(s, 0.0, c) * 0.35);`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `
        vec3 p = vec3(position.x * (0.8 + aOffset.w * 0.6), 0.0, 0.0);
        p = vec3(p.x * c, 0.0, -p.x * s);
        float t = uv.y;
        // Wind: large rolling gusts + small flutter, bends more toward the tip.
        float gust = fbm2(base * 0.05 + vec2(uTime * 0.25, uTime * 0.11));
        float flutter = sin(uTime * 3.5 + aOffset.w * 20.0 + base.x * 0.7) * 0.12;
        vec2 bend = vec2(0.65, 0.35) * (gust * 0.9 + flutter) ;
        // Players push grass away.
        for (int i = 0; i < 8; i++) {
          vec2 d = base - uPlayers[i].xz;
          float l = length(d);
          float infl = (1.0 - smoothstep(0.2, 0.9, l)) * step(abs(uPlayers[i].y - h0), 2.0);
          bend += (d / max(l, 0.001)) * infl * 1.3;
        }
        float bendAmt = t * t;
        p.xz += bend * bendAmt * bladeH;
        p.y = t * bladeH * (1.0 - 0.25 * dot(bend, bend) * bendAmt);
        vec3 transformed = vec3(base.x, h0, base.y) + p;
        vWPosG = transformed;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
        varying float vBladeT;
        varying float vRand;
        varying vec3 vWPosG;
        varying vec4 vBiomeG;
        ${GLSL_NOISE}`,
    )
    .replace(
      "#include <normal_fragment_begin>",
      // Same lighting on both faces of a blade (no dark back faces).
      "#include <normal_fragment_begin>\nnormal = normalize(vNormal);",
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `#include <color_fragment>
        vec4 bw = vBiomeG;
        vec3 root = vec3(0.15, 0.27, 0.06) * bw.x + vec3(0.36, 0.28, 0.12) * bw.y + vec3(0.13, 0.19, 0.15) * bw.z + vec3(0.09, 0.11, 0.04) * bw.w;
        vec3 tip = mix(vec3(0.40, 0.52, 0.14), vec3(0.58, 0.55, 0.20), smoothstep(0.55, 0.8, fbm2(vWPosG.xz * 0.04)));
        tip = tip * bw.x + vec3(0.74, 0.62, 0.34) * bw.y + vec3(0.46, 0.52, 0.44) * bw.z + vec3(0.36, 0.46, 0.08) * bw.w;
        diffuseColor.rgb = mix(root, tip, vBladeT) * (0.85 + 0.3 * vRand);`,
    )
    .replace(
      "#include <aomap_fragment>",
      `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(0.6, 1.0, vBladeT);
        reflectedLight.directDiffuse *= mix(0.75, 1.0, vBladeT);`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        // Fake translucency: tips glow a little when lit.
        totalEmissiveRadiance += diffuseColor.rgb * vBladeT * vBladeT * 0.18;`,
    );
}
