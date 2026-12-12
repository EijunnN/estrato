import * as T from "three";
import { black, gold, Hull, ice, ochre, steel, white } from "./model";

const up = new T.Vector3(0, 1, 0);
const noseAxis = new T.Vector3();
const q = T.MathUtils.clamp;
function engine(main: boolean, ion = false) {
  const b = new Hull(),
    r = main ? 1.45 : 0.62;
  const h = main ? 8 : 6;
  b.tube(white, h / 2, r, h);
  b.tube(black, 0.34, r * 1.06, 0.75);
  b.tube(steel, h + 0.6, r * 0.55, 1.2, r);
  b.tube(ochre, h - 0.55, r * 1.02, 0.8);
  for (const y of [1.25, h - 1.45]) b.tube(black, y, r * 1.02, 0.22);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.box(i % 2 ? steel : black, r * Math.cos(a), h * 0.48, r * Math.sin(a), 0.115, h * 0.52, 0.115);
  }
  b.tube(steel, -0.5, r * 0.5, 1, r * 0.85);
  b.tube(ion ? ice : gold, -1, r * 0.85, 0.2);
  if (ion) {
    b.tube(black, 3.8, 1.52, 3);
    for (const y of [2.4, 3.8, 5.2]) b.tube(ice, y, 1.57, 0.24);
    b.tube(ochre, 9.5, 0.12, 2.4, 0.84);
  }
  const mesh = b.mesh();
  const plume = new T.Mesh(
    new T.ConeGeometry(r * 0.8, 1, 12, 1, true).rotateX(Math.PI).translate(0, -0.5, 0),
    new T.MeshBasicMaterial({
      color: ion ? ice : gold,
      fog: false,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  plume.position.y = -1;
  mesh.add(plume);
  return { mesh, plume };
}

function course(t: number, top: T.Vector3, end: T.Vector3, out: T.Vector3) {
  const u = q((t - 6) / 8, 0, 1);
  out.copy(top);
  out.y += 1 + 300 * u ** 2;
  const x = end.x - top.x,
    z = end.z - top.z;
  out.x += x * 0.19 * u ** 3;
  out.z += z * 0.19 * u ** 3;
  if (t <= 14) return;
  // Hermite arc with the same velocity on both sides of stage separation.
  const v = q((t - 14) / 7, 0, 1);
  const tangent = 7 * v * (1 - v) ** 2;
  out.lerp(end, v * v * (3 - 2 * v));
  out.x += (tangent * x * 0.19 * 3) / 8;
  out.z += (tangent * z * 0.19 * 3) / 8;
  out.y += 75 * tangent;
}
export class Ark {
  readonly root = new T.Group();
  readonly carrier = new T.Group();
  readonly upper = engine(true, true);
  readonly lower = Array.from({ length: 5 }, (_, i) => engine(i === 0));
  private detached = false;
  private readonly split = new T.Vector3();
  private readonly spin = new T.Quaternion();
  private readonly velocity = new T.Vector3();
  constructor() {
    this.root.add(this.carrier);
    this.carrier.add(this.upper.mesh);
    this.upper.mesh.position.y = 10;
    for (const part of this.lower) this.root.add(part.mesh);
  }
  pose(t: number, top: T.Vector3, end: T.Vector3) {
    const age = Math.max(0, t - 14);
    const thrust = q((t - 5.75) * 4, 0, 1);
    course(t, top, end, this.carrier.position);
    course(t + 0.01, top, end, noseAxis);
    if (t > 6 && t < 21)
      this.carrier.quaternion.setFromUnitVectors(up, noseAxis.sub(this.carrier.position).normalize());
    this.carrier.visible = t < 21;
    this.upper.mesh.visible = t > 0.25;
    const rise = T.MathUtils.smoothstep(t, 0, 4);
    this.upper.mesh.scale.setScalar(rise);
    this.upper.mesh.position.y = 10 * rise;
    this.upper.plume.scale.y = age > 0 ? 22 + 2 * Math.sin(t * 60) : 0;
    this.upper.plume.visible = age > 0;
    if (!this.detached) {
      this.detached = t >= 14;
      const base = Math.min(14, t);
      course(base, top, end, this.split);
      course(base - 0.01, top, end, this.velocity);
      this.velocity.subVectors(this.split, this.velocity).multiplyScalar(100);
      this.spin.setFromUnitVectors(up, t > 6 ? noseAxis.copy(this.velocity).normalize() : up);
    }
    this.lower.forEach(({ mesh, plume }, i) => {
      const a = (i * Math.PI) / 2;
      const r = i ? 2.12 + age * 15 : 0;
      const scale = rise * (1 - T.MathUtils.smoothstep(age, 4, 7));
      mesh.visible = scale > 0;
      mesh.scale.setScalar(scale);
      mesh.position
        .set(Math.cos(a) * r, i ? 0.7 : 0, Math.sin(a) * r)
        .multiplyScalar(rise)
        .applyQuaternion(this.spin);
      mesh.position.add(this.split).addScaledVector(this.velocity, age * 0.48);
      mesh.position.y -= age * age * 7;
      mesh.quaternion.copy(this.spin);
      mesh.rotateZ(age * (i % 2 ? 1 : -1) * (0.5 + i * 0.21));
      mesh.rotateX(Math.sin(a) * age);
      plume.visible = thrust > 0 && age < 2;
      plume.scale.y = thrust * (i ? 7 : 12) * (1 + 0.16 * Math.sin(57 * t + i)) * Math.max(0, 1 - age * 0.5);
    });
  }
}
