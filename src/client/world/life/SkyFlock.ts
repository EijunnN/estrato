import * as THREE from "three";
import { aerial, solar } from "../../render/atmo/air";
import type { QualitySettings } from "../../render/Quality";

/** Two staggered chevrons of manta gliders. Local X runs along the wing. */
export class SkyFlock {
  readonly mesh: THREE.InstancedMesh;
  private time = { value: 0 };
  constructor(seed: number, q: QualitySettings) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          0, 0.13, 1.14, 0, 0.32, -0.23, 0, 0, -1.12, -0.52, 0.09, 0.31, -1.93, 0.2, -0.86, -0.66, 0, -0.48, 0.52, 0.09,
          0.31, 1.93, 0.2, -0.86, 0.66, 0, -0.48, 0, 0.05, -1.85,
        ],
        3,
      ),
    );
    geo.setIndex([0, 1, 3, 3, 1, 5, 3, 5, 4, 1, 2, 5, 0, 6, 1, 6, 8, 1, 6, 7, 8, 1, 8, 2, 5, 2, 9, 8, 9, 2]);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
        uSolar: solar,
        uTime: this.time,
        uStart: { value: ((seed >>> 0) % 628) * 0.01 },
      },
      fog: true,
      side: THREE.DoubleSide,
      vertexShader: `
 uniform float uTime,uStart;
 varying float edge;
 #include <fog_pars_vertex>
 void main(){
 float i=float(gl_InstanceID);
 float school=${q.level === "low" ? "0." : "step(6.5,i)"};
 float idx=i-school*7.;
 float lane=ceil(idx*.5);
 float flank=mod(idx,2.)*2.-1.;
 float a=uStart+school*3.1+uTime*(.061+.013*school)-lane*.049;
 float radius=102.+school*30.+flank*lane*5.+sin(i+uTime*.26)*1.6;
 vec2 dir=vec2(cos(a),sin(a));
 vec2 center=cameraPosition.xz+radius*dir;
 float height=59.+school*19.+sin(a*3.)*6.+sin(a*4.+i)*2.3;
 vec3 p=position;
 edge=abs(p.x);
 p.y+=p.x*(.19+.12*sin(2.*a))+edge*edge*.16*sin(uTime*3.9+i)*smoothstep(.12,.83,.5+.5*sin(uTime*.63+i));
 vec2 xz=center+p.x*dir+p.z*vec2(-dir.y,dir.x);
 vec4 mvPosition=viewMatrix*vec4(xz.x,height+p.y,xz.y,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`,
      fragmentShader: `
 varying float edge;
 uniform vec3 uSolar;
 #include <fog_pars_fragment>
 void main(){
 gl_FragColor=vec4(mix(vec3(.018,.023,.042),vec3(.12,.24,.26),smoothstep(1.35,1.92,edge))*(.24+.76*max(uSolar.y,0.)),1.);
 #include <fog_fragment>
 }`,
    });
    mat.onBeforeCompile = aerial;
    this.mesh = new THREE.InstancedMesh(geo, mat, { low: 8, medium: 12, high: 14 }[q.level]);
    this.mesh.frustumCulled = false;
  }
  update(t: number) {
    this.time.value = t;
  }
}
