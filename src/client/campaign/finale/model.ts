import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const gold = new T.Color(4, 1.55, 0.22),
  ice = new T.Color(0.32, 3.4, 5);
export const steel = 0x788ba2,
  white = 0xe1edf1,
  black = 0x192636,
  ochre = 0xe18a33;

/** Bake painted panels into a single draw per articulated piece. */
export class Hull {
  private parts: T.BufferGeometry[] = [];
  add(g: T.BufferGeometry, c: T.ColorRepresentation, x = 0, y = 0, z = 0, angle = 0) {
    const n = g.getAttribute("position").count;
    const colors = new Float32Array(3 * n);
    const paint = new T.Color(c);
    const normal = g.getAttribute("normal");
    for (let i = 0; i < n; i++) {
      const k = paint.r > 1 || paint.g > 1 ? 1 : 0.68 + 0.24 * normal.getY(i) - 0.18 * normal.getX(i);
      colors.set([paint.r * k, paint.g * k, paint.b * k], i * 3);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    this.parts.push(g.rotateZ(angle).translate(x, y, z));
  }
  box(c: T.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, a);
  }
  tube(c: T.ColorRepresentation, y: number, r: number, h: number, base = r) {
    this.add(new T.CylinderGeometry(r, base, h, 20), c, 0, y);
  }
  mesh() {
    const g = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false }));
  }
}

/** Soft HDR diffraction around an engine or a docking flash. */
export function flare(color: T.Color) {
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: color.clone() }, power: { value: 1 } },
    vertexShader: `varying vec2 v;
 void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float power;
 void main(){
 float r=length(v);
 float halo=exp(-r*6.)+.8*exp(-r*24.);
 float streak=exp(-abs(v.y)*140.-abs(v.x)*4.);
 gl_FragColor=vec4(tint*(halo+streak)*power*(1.-smoothstep(.7,1.,r)),1.);
 }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  return new T.Mesh(new T.PlaneGeometry(1, 1), material);
}

export function disposeTree(root: T.Object3D) {
  root.removeFromParent();
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose();
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      const mat: T.Material | T.Material[] = o.material;
      for (const m of Array.isArray(mat) ? mat : [mat]) m.dispose();
    }
    if (o instanceof T.PointLight) o.dispose();
  });
  root.clear();
}
