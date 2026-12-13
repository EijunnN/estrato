import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { aerial, solar } from "../../render/atmo/air";
import { GLSL_NOISE } from "../../render/glsl";
import { DISK_GLSL } from "../../render/sky/singularity.glsl";
import { GLSL_HEIGHTMAP, type LocalHeightmap } from "../streaming/LocalHeightmap";

/**
 * Lake surface at sea level. A large plane that follows the camera; depth comes
 * from the local terrain heightmap → depth-based color/absorption, transparent
 * shallows and animated shore foam. Reflections come from the baked sky
 * environment (so the planets reflect too), with animated micro-normals.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(heightmap: LocalHeightmap, giant: THREE.Vector3, low: boolean, legacy = false) {
    this.uniforms = { ...heightmap.uniforms, uSolar: solar, uGiant: { value: giant }, uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.145,
      metalness: 0,
      transparent: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.15,
    });
    mat.onBeforeCompile = (s) => {
      aerial(s);
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWaterW;")
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvWaterW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vWaterW;
          uniform float uTime;
          ${GLSL_NOISE}
          ${GLSL_HEIGHTMAP}
          uniform vec3 uSolar,uGiant;
          ${legacy ? "" : DISK_GLSL}
          float wFoam,wCaustic;`,
        )
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          {
            vec2 rel = (vWaterW.xz - uHMOrigin) / uHMSpacing;
            bool inside = all(greaterThan(rel, vec2(1.0))) && all(lessThan(rel, vec2(uHMVerts - 2.0)));
            float depth = inside ? max(${WORLD.SEA_LEVEL.toFixed(2)} - terrainHeight(vWaterW.xz), 0.0) : 30.0;
            float k = 1.0 - exp(-depth * 0.45);
            diffuseColor.rgb=mix(vec3(.052,.48,.42),vec3(.009,.06,.105),k);
            wFoam=0.;
            wCaustic=0.;
            float footprint=max(length(dFdx(vWaterW)),length(dFdy(vWaterW)));
            if(depth<3.2){
              vec2 p=vWaterW.xz;
              float a=vnoise2(p*1.43+vec2(.31,-.23)*uTime);
              float b=vnoise2(p*2.16+vec2(-.24,.19)*uTime);
              float lines=abs(sin(5.2*a+3.4*b+.65*sin(p.x*3.+uTime)));
              float threads=abs(sin(6.1*b-4.6*a+.7*sin(p.y*3.1-uTime*.7)));
              float light=1.-smoothstep(.015,.22,min(lines,threads));
              float closeRange=1.-smoothstep(.022,.17,footprint);
              wCaustic=light*closeRange*(.36+.35*a)*(1.-smoothstep(.48,3.2,depth))*smoothstep(.02,.36,uSolar.y);
              float chop=mix(a,b,.38);
              float band=1.-smoothstep(.015,.55,depth+.34*(chop-.5));
              float curl=abs(sin(depth*11.-uTime*1.51+chop*5.));
              wFoam=band*smoothstep(.22,.62,chop)*(.24+.76*(1.-smoothstep(.09,.61,curl)));
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.96,1.),wFoam);
            }
            diffuseColor.a=mix(.29,.965,1.-exp(-depth*.73));
          }`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.7, wFoam);")
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `#include <normal_fragment_maps>
          {
            vec2 p = vWaterW.xz;
            float t = uTime;
            vec2 q=p*.79+vec2(.25,.11)*t;
            vec2 n=vec2(vnoise2(q),vnoise2(q+37.))-.5;
            float details=1.-smoothstep(14.,53.,length(vViewPosition));
            vec2 r=p*2.74-vec2(.43,-.32)*t;
            n+=.59*(vec2(vnoise2(r),vnoise2(r+67.))-.5);
            ${low ? "" : "n+=.27*details*(vec2(vnoise2(p*6.3+t*.47),vnoise2(p*6.3-t*.38+9.))-.5);"}
            vec3 pw=vec3(n.x,0.,n.y)*.29;
            float fade = 1.0 - smoothstep(30.0, 200.0, length(vViewPosition));
            normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz * fade);
          }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
          vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
          vec3 Vw=normalize(cameraPosition-vWaterW);
          float grazing=1.-clamp(dot(Nw,Vw),0.,1.);
          float fresnel=.0204+.9796*pow(grazing,5.);
          vec3 ray=reflect(-Vw,Nw);
          float day=smoothstep(0.,.14,uSolar.y);
          float night=1.-smoothstep(-.32,.0,uSolar.y);
          float spec=pow(clamp(dot(ray,uSolar),0.,1.),270.);
          vec3 reflection=${legacy ? "vec3(.12,.14,.34)*pow(clamp(dot(ray,uGiant),0.,1.),46.)*night" : "reflectedDisk(ray,uGiant)*(.17+.88*night)"};
          vec3 sunTint=mix(vec3(1.,.42,.12),vec3(1.,.85,.53),smoothstep(.0,.55,uSolar.y));
          vec3 glint=sunTint*spec*day*3.7+reflection;
          float openWater=1.-wFoam;
          diffuseColor.a=mix(diffuseColor.a,1.,max(fresnel,wFoam));
          outgoingLight+=openWater*(vec3(.28,.53,.38)*wCaustic+glint*(.36+fresnel));
          #ifdef USE_FOG
            outgoingLight+=fogColor*fresnel*.37*openWater;
          #endif
          #include <opaque_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => `water-v5-${low}-${legacy}`;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mat);
    this.mesh.position.y = WORLD.SEA_LEVEL;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
  }

  update(time: number, camera: THREE.Vector3) {
    this.uniforms.uTime!.value = time;
    this.mesh.position.x = Math.round(camera.x / 64) * 64;
    this.mesh.position.z = Math.round(camera.z / 64) * 64;
  }
}
