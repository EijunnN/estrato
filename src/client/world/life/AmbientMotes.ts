import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { mulberry32 } from "../../../shared/util/math";
import type { BiomeWeights, WorldGen } from "../../../shared/world/worldgen";
import { solar } from "../../render/atmo/air";
import type { QualitySettings } from "../../render/Quality";
import { GLSL_HEIGHTMAP, type LocalHeightmap } from "../streaming/LocalHeightmap";

/** World-locked, wrapping volume. Only the local biome and time change on the CPU. */
export class AmbientMotes {
  readonly mesh: THREE.InstancedMesh;
  private weights: BiomeWeights = [1, 0, 0, 0];
  private biome = { value: new THREE.Vector4() };
  private night = { value: 0 };
  private wind = { value: 0 };
  private time = { value: 0 };
  constructor(
    private world: WorldGen,
    map: LocalHeightmap,
    q: QualitySettings,
  ) {
    const count = { low: 180, medium: 260, high: 360 }[q.level];
    const rng = mulberry32(world.seed ^ 0x98dc);
    const geo = new THREE.PlaneGeometry();
    const seeds = Float32Array.from({ length: count * 4 }, rng);
    geo.setAttribute("seed4", new THREE.InstancedBufferAttribute(seeds, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...map.uniforms,
        uNight: this.night,
        uSolar: solar,
        uTime: this.time,
        uWeights: this.biome,
        uWind: this.wind,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
 attribute vec4 seed4;
 uniform float uTime,uNight,uWind;
 uniform vec3 uSolar;
 uniform vec4 uWeights;
 varying vec3 tint;
 varying vec2 disc;
 ${GLSL_HEIGHTMAP}
 void main(){
 vec4 b=uWeights;
 float phase=seed4.w*62.83;
 float t=uTime*(.77+.4*seed4.z);
 float fire=b.x*uNight;
 float rise=fract(seed4.z+t*.11);
 float pulse=.5+.5*sin(t*2.25+phase);
 vec2 drift=vec2(.23,.12)*uWind*(.77+.4*seed4.z)+vec2(sin(t+phase),cos(.73*t+phase))*.46;
 vec2 d=mod(seed4.xy*36.+drift-cameraPosition.xz+18.,36.)-18.;
 vec2 xz=cameraPosition.xz+d;
 float floorY=max(${WORLD.SEA_LEVEL.toFixed(1)},terrainHeight(xz));
 float h=dot(b,vec4(mix(5.5,2.4,uNight),1.8,4.2,3.8));
 float y=floorY+.35+h*mix(seed4.z,rise,b.w)+.21*sin(phase+t*1.7);
 float fade=(1.-smoothstep(12.,18.,length(d)))*(1.-smoothstep(6.,15.,abs(y-cameraPosition.y)));
 fade*=mix(1.,smoothstep(0.,.12,min(rise,1.-rise)),smoothstep(.0,.25,b.w));
 vec4 mv=viewMatrix*vec4(xz.x,y,xz.y,1.);
 float size=mix(.063,.135,fire)*(.7+.7*seed4.w);
 mv.xy+=position.xy*size;
 gl_Position=projectionMatrix*mv;
 disc=position.xy*2.;
 vec3 lantern=mix(vec3(4.,5.,.45),vec3(.35,3.7,4.3),step(.72,seed4.w))*(.06+pulse*pulse);
 vec3 day=vec3(1.5,1.06,.36)*b.x+vec3(.93,.52,.18)*b.y+vec3(1.4,2.,2.7)*b.z*(.4+pulse*max(uSolar.y,0.));
 tint=(day*(1.-.94*uNight)+fire*lantern+b.w*vec3(.61,1.54,.09))*fade*smoothstep(.4,2.,-mv.z);
 }`,
      fragmentShader: `
 varying vec3 tint;
 varying vec2 disc;
 void main(){
 float r=dot(disc,disc);
 float k=exp(-32.*r)+.19*exp(-5.*r);
 gl_FragColor=vec4(tint*k,1.);
 }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
  }
  update(time: number, eye: THREE.Vector3, night: number) {
    this.world.biomeWeights(eye.x, eye.z, this.weights);
    this.biome.value.fromArray(this.weights);
    this.wind.value += (time - this.time.value) * (1 + this.weights[1] * 2.7);
    this.time.value = time;
    this.night.value = night;
  }
}
