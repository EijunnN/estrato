import * as T from "three";
import type { MachineLook } from "../MachineView";

// Each stream leaves a moving lip on the rising (negative X) side. Fixed seeds,
// one draw for the whole cascade and impact spray, no per-frame buffer uploads.
function cascade() {
  const geo = new T.BufferGeometry();
  const seeds = Float32Array.from({ length: 2400 * 3 }, () => Math.random());
  geo.setAttribute("position", new T.BufferAttribute(seeds, 3));
  geo.boundingSphere = new T.Sphere(new T.Vector3(-3, 2, 0), 4);
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, turn: { value: 0 }, speed: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time,turn,speed;
      varying float alpha;
      void main(){
        float z=position.x*2.52-1.26;
        float age=fract(position.y+time*.94);
        float pitch=.392699;
        float a=mod(turn+pitch*.5,pitch)-pitch*.5+(floor(position.z*9.)-3.)*pitch;
        float r=3.63-.1*abs(z);
        vec3 p=vec3(-r*cos(a),2.8+r*sin(a),z);
        p.x-=age*(.5+position.y);
        p.y-=age*age*6.8;
        if(position.z>.78){
          p=vec3(-2.2-age*(1.+position.x*1.6),.04+age*(1.-age)*position.y*2.,z);
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(70./max(.1,-mv.z),1.,12.);
        alpha=speed*(1.-age)*smoothstep(.0,.13,p.y)*(1.-smoothstep(33.,65.,-mv.z));
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(.71,.91,1.,alpha*.67*max(0.,1.-dot(uv,uv)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new T.Points(geo, material);
}

export class HydroFx {
  private water?: ReturnType<typeof cascade>;
  private speed = 0;
  constructor(
    private rotor: T.Mesh,
    group: T.Group,
    live: boolean,
  ) {
    rotor.position.y = 2.8;
    if (live) {
      this.water = cascade();
      group.add(this.water);
    }
  }
  apply(look: MachineLook, dt: number, time: number) {
    const target = look.working ? 0.24 + 0.28 * look.fill + 0.16 * look.load : 0;
    this.speed = T.MathUtils.damp(this.speed, target, 1.8, dt);
    this.rotor.rotation.z -= dt * this.speed;
    if (!this.water) return;
    this.water.visible = this.speed > 0.01;
    const u = this.water.material.uniforms;
    u.time.value = time;
    u.turn.value = -this.rotor.rotation.z;
    u.speed.value = Math.min(1, this.speed * 2);
  }
  dispose() {
    this.water?.removeFromParent();
    this.water?.geometry.dispose();
    this.water?.material.dispose();
  }
}
