import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { MachineType } from "../../../shared/data/machines";

const vanes = mergeGeometries(
  Array.from({ length: 10 }, (_, i) =>
    new T.BoxGeometry(0.24, 0.07, 0.63)
      .rotateZ(0.42)
      .translate(0, 0, 0.52)
      .rotateY((i * Math.PI) / 5),
  ),
);
const steel = new T.MeshStandardMaterial({ color: 0x8497a4, metalness: 0.68, roughness: 0.36 });
const disk = new T.CircleGeometry(4.44, 80).rotateX(-Math.PI / 2);
function vortex() {
  return new T.Mesh(
    disk,
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, speed: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
  void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
  uniform float time,speed;
  void main(){
   float r=length(p)*.225;
   float a=atan(p.y,p.x)+r*4.+time*2.;
   float twist=sin(a*9.+sin(a*4.+time)+r*12.);
   float foam=pow(max(0.,twist*.5+.5),5.)*(.6+.4*sin(r*74.-time*6.));
   vec3 tint=mix(vec3(.002,.038,.06),vec3(.025,.31,.4),r);
   gl_FragColor=vec4(tint+vec3(.52,.92,1.)*foam*r,speed*(1.-smoothstep(.85,1.,r))*.92);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    }),
  );
}
export function impellers(type: MachineType, parent: T.Group) {
  if (!["pump2", "pump3", "pump4", "thermal"].includes(type)) return;
  const group = new T.Group();
  const rotors: T.Mesh[] = [];
  function fan(x: number, y: number, z: number, r: number, pitch = 0) {
    const mount = new T.Group();
    mount.position.set(x, y, z);
    mount.rotation.x = pitch;
    const rotor = new T.Mesh(vanes, steel);
    rotor.scale.setScalar(r);
    mount.add(rotor);
    group.add(mount);
    rotors.push(rotor);
  }
  const water = type === "pump4" ? vortex() : undefined;
  if (water) {
    water.position.y = 0.075;
    group.add(water);
    fan(0, 0.14, 0, 4.9);
  }
  for (const s of [-1, 1]) {
    if (type === "thermal") fan(s * 2.35, 8.03, 2.38, 0.74, Math.PI / 2);
    if (type === "pump2") fan(s * 1.43, 1.9, -2.16, 0.65, -Math.PI / 2);
    if (type === "pump3") for (const z of [-2.44, 2.44]) fan(s * 3.22, 6.36, z, 0.74);
  }
  parent.add(group);
  return {
    group,
    update(spin: number, speed: number) {
      for (const r of rotors) r.rotation.y = spin * (water ? 1.2 : 8);
      if (water) {
        water.material.uniforms.time!.value = spin;
        water.material.uniforms.speed!.value = speed;
        water.visible = speed > 0.01;
      }
    },
    dispose() {
      water?.material.dispose();
    },
  };
}
