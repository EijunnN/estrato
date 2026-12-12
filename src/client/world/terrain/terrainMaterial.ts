import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { aerial, solar } from "../../render/atmo/air";
import { cloudShadow } from "../../render/atmo/cloudShadow";
import { GLSL_NOISE } from "../../render/glsl";
import { receiveAo } from "../../render/post/receiveAo";
import { depositUniform, GLSL_DEPOSITS } from "../deposits/depositMask";
import { GLSL_BIOME_PALETTE } from "./biomePalette";
import { GLSL_TERRAIN_MASKS } from "./masks";
import { GLSL_RELIEF } from "./relief";
import { GLSL_SITES, GRAVEL_EDGE, siteUniforms } from "./siteMask";

export function createTerrainMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    aerial(shader);
    receiveAo(shader, true);
    cloudShadow(shader);
    Object.assign(shader.uniforms, siteUniforms, { uDeposits: depositUniform, uSolar: solar });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aBiome;\nvarying vec4 vBiome;\nvarying vec3 vWPos;\nvarying vec3 vWNormal;",
      )
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvBiome = aBiome;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vBiome;
        varying vec3 vWPos;
        varying vec3 vWNormal;
        ${GLSL_NOISE}
        ${GLSL_BIOME_PALETTE}
        ${GLSL_RELIEF}
        ${GLSL_SITES}
        uniform vec3 uSolar;
        ${GLSL_TERRAIN_MASKS}
        ${GLSL_DEPOSITS}
        float tRough;
        vec3 tEmit;
        vec3 tNormalPerturb;`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          vec3 wp = vWPos;
          vec3 wn = normalize(vWNormal);
          float up = wn.y;
          vec4 bw = vBiome / max(dot(vBiome,vec4(1.0)),0.001);
          float dist = length(vViewPosition);
          float pixel = max(length(dFdx(wp)),length(dFdy(wp)));
          float fine = (1.0-smoothstep(9.0,34.0,dist))*(1.0-smoothstep(0.012,0.055,pixel));
          float sandFine=1.0-smoothstep(0.003,0.013,pixel);
          float broad = vnoise2(wp.xz/35.0);
          float patchNoise = vnoise2(wp.xz/6.0+broad);
          float soil = vnoise2(wp.xz*1.8+patchNoise);
          float moisture = smoothstep(0.23,0.8,broad*0.62+patchNoise*0.38);
          float stone = 1.0-smoothstep(0.70,0.89,up+(soil-0.5)*0.065);
          float sea = wp.y - ${WORLD.SEA_LEVEL.toFixed(1)};
          float wet = 1.0-smoothstep(0.0,1.2,sea+(soil-0.5)*0.36);
          float apron;
          float g = grassMask(wp,up)*depositClear(wp.xz,apron);
          g *= dot(bw,vec4(1.0,0.065,0.75,0.32))*smoothstep(0.12,0.5,patchNoise*0.65+soil*0.35);
          vec3 col = mix(biomeDirt(bw,patchNoise),biomeGrass(bw,1.0-moisture),g);
          vec3 sand = mix(vec3(0.61,0.49,0.32),vec3(0.68,0.32,0.14),bw.y);
          col=mix(sand,col,smoothstep(0.35,1.6,sea+0.3*(soil-0.5)));
          vec4 bed = vec4(0.5,0.0,0.0,0.0);
          float geological = 1.0-smoothstep(55.0,145.0,dist);
          if(stone>0.001 && geological>0.0) bed=strata(wp,wn,fine);
          vec3 rock=biomeRock(bw,smoothstep(0.04,0.88,mix(0.5,bed.x,geological)));
          col=mix(col,rock,stone);
          col *= (0.78+0.42*soil)*(1.04-0.22*moisture);
          float snow=bw.z*smoothstep(2.5,8.0,wp.y+3.0*(patchNoise-0.5)+soil)*smoothstep(0.73,0.94,up);
          col=mix(col,vec3(0.75,0.84,0.95)*(0.86+0.18*soil),snow);
          float vein=0.0;
          if(bw.w>0.001) vein=bw.w*(1.0-stone)*(1.0-smoothstep(0.009,0.052,abs(fbm2(wp.xz*0.15+13.0)-0.48)));
          col=mix(col,vec3(0.22,0.42,0.037),vein);
          tEmit=vec3(0.08,0.38,0.012)*vein;
          float edge = siteDistance(wp.xz);
          float yard = (1.0-smoothstep(0.04,${GRAVEL_EDGE},edge+0.45*(soil-0.5)))*smoothstep(0.0,0.25,sea);
          float gravel=max(yard,apron*0.93);
          col=mix(col,mix(vec3(0.072,0.058,0.052),vec3(0.25,0.22,0.18),soil),gravel);
          col*=1.0-0.35*yard*(1.0-smoothstep(0.05,0.62,edge));
          tRough=mix(mix(0.9,0.74,stone),0.54,snow);
          tRough=mix(mix(tRough,0.29,vein),0.96,gravel);
          tNormalPerturb=-clamp(bed.yzw,vec3(-3),vec3(3))*stone*geological*0.105;
          if(fine>0.0){
            vec3 grain=relief(wp.xz*17.0);
            vec3 fleck=relief(wp.xz*63.0+grain.x*0.27);
            float gritLight=(fleck.x-0.5)*sandFine;
            vec3 grit=relief(wp.xz*4.5);
            float pebble=smoothstep(0.65,0.88,grit.x);
            float ripple=wp.x*19.0+wp.z*6.0+soil*3.0;
            float dune=bw.y*(1.0-gravel);
            float flatDetail=fine*(1.0-stone);
            col*=1.0+flatDetail*(gritLight*0.52+(grain.x-0.5)*0.46+(pebble-0.15)*(0.33+0.4*gravel)+0.089*sin(ripple)*dune);
            vec2 micro=fleck.yz*0.16*sandFine+grain.yz*0.15+grit.yz*(0.12+0.3*pebble)+vec2(0.16,0.05)*cos(ripple)*dune;
            tNormalPerturb.xz-=micro*flatDetail*(1.0-snow*0.62);
            vec3 halfSun=normalize(uSolar+normalize(cameraPosition-wp));
            float glint=pow(max(dot(normalize(wn+tNormalPerturb),halfSun),0.0),48.0);
            tEmit+=vec3(0.75,0.9,1.0)*smoothstep(0.76,0.94,fleck.x)*sandFine*glint*snow*fine*smoothstep(0.02,0.3,uSolar.y);
          }
          // Filter the last centimetres of stone grain at grazing angles.
          if(stone*sandFine>0.0) {
            float dust=vnoise3(wp*43.0)-0.5;
            col*=1.0+0.48*dust*stone*sandFine;
          }
          tNormalPerturb-=wn*dot(wn,tNormalPerturb);
          tRough=mix(tRough,0.22,wet);
          diffuseColor.rgb=col*(1.0-0.37*wet);
        }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = tRough;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += tEmit;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 pw = tNormalPerturb;
          // Convert world-space perturbation to view space and fade with distance.
          float fade = 1.0 - smoothstep(35.0, 100.0, length(vViewPosition));
          normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz * fade);
        }`,
      );
  };
  mat.customProgramCacheKey = () => "terrain-v3";
  return mat;
}
