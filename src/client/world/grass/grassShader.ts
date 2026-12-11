import type * as THREE from "three";
import { GLSL_NOISE } from "../../render/glsl";
import { GLSL_DEPOSITS } from "../deposits/depositMask";
import { GLSL_HEIGHTMAP } from "../streaming/LocalHeightmap";
import { GLSL_TERRAIN_MASKS } from "../terrain/masks";
import { GLSL_SITES, GRASS_EDGE } from "../terrain/siteMask";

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
        ${GLSL_SITES}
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
        float mask = grassMask(vec3(base.x, h0, base.y), tn.y) * depositClear(base, apron) * (1.0 - apron * 0.7) * smoothstep(0.0, ${GRASS_EDGE}, siteDistance(base));
        float fade = 1.0 - smoothstep(uRadius * 0.6, uRadius, dist);
        // Biomes (LocalHeightmap): dry tufts in the badlands, short cold grass on the tundra, thin and stunted on toxic soil.
        vec4 bw = texture2D(uBiome, (base - uHMOrigin) / uBiomeSize);
        bw /= max(bw.x + bw.y + bw.z + bw.w, 0.001);
        vBiomeG = bw;
        float clump = vnoise2(base * 0.36) * 0.68 + vnoise2(base * 0.105) * 0.32;
        float snow = smoothstep(3.0,9.0,h0)*smoothstep(0.72,0.9,tn.y);
        float cutoff = dot(bw,vec4(0.22,0.57,0.48+0.35*snow,0.59));
        float cluster = smoothstep(cutoff,cutoff+0.18,clump+aOffset.w*0.1);
        float biomeH = dot(bw,vec4(1.0,0.57,0.46,0.38));
        float growth = mask * fade * cluster * biomeH;
        float bladeH = (0.23 + 0.34*aOffset.w) * growth * (0.65 + 0.7*clump);
        vBladeT = uv.y;
        vRand = aOffset.w;
        float c = cos(aOffset.z), s = sin(aOffset.z);
        mat2 yaw = mat2(c,-s,s,c);
        vec2 facing = yaw * normal.xz;
        vec3 objectNormal = normalize(vec3(facing.x*0.38, 1.0, facing.y*0.38));`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `
        vec2 spread = yaw * position.xz * (0.95 + aOffset.w*0.42) * growth;
        vec3 p = vec3(spread.x,0.0,spread.y);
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
        p.y = position.y * bladeH * (1.0 - 0.25 * dot(bend, bend) * bendAmt);
        vec3 transformed = vec3(base.x, h0-0.022, base.y) + p;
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
        uniform vec3 uSolar;`,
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
        vec3 root = vec3(0.045,0.16,0.10)*bw.x + vec3(0.30,0.15,0.04)*bw.y
          + vec3(0.09,0.17,0.17)*bw.z + vec3(0.14,0.035,0.20)*bw.w;
        vec3 tip = mix(vec3(0.09,0.58,0.43),vec3(0.44,0.68,0.18),vRand);
        tip = tip*bw.x + vec3(0.86,0.51,0.13)*bw.y + vec3(0.51,0.67,0.62)*bw.z
          + mix(vec3(0.52,0.18,0.58),vec3(0.49,0.73,0.05),vRand)*bw.w;
        diffuseColor.rgb = mix(root,tip,vBladeT)*(0.8+0.35*vRand);`,
    )
    .replace(
      "#include <aomap_fragment>",
      `#include <aomap_fragment>
        float ao = mix(0.32,1.0,vBladeT);
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.directDiffuse *= ao;
        float back = max(0.0,dot(normalize(vWPosG-cameraPosition),uSolar));
        float sunlit = smoothstep(0.0,0.2,uSolar.y)*vBladeT*vBladeT;
        reflectedLight.directDiffuse *= 1.0 + sunlit*0.18;
        totalEmissiveRadiance += tip*vec3(1.36,1.08,.52)*sunlit*back*back*back*vCloud;`,
    );
}
