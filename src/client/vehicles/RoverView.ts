import * as T from "three";
import type { RoverState } from "../../shared/vehicles/rover";
import { height, type Road, wheels } from "../../shared/vehicles/roverPhysics";
import { machineGeometry } from "../machines/machineLibrary";
import { machineMaterial } from "../materials/industrialMaterial";

const pane = new T.PlaneGeometry(1, 1);
const tint = new T.MeshStandardMaterial({
  color: 0x407994,
  transparent: true,
  opacity: 0.24,
  roughness: 0.15,
  metalness: 0.45,
  side: T.DoubleSide,
  depthWrite: false,
});
const lens = new T.BoxGeometry();
const red = new T.MeshBasicMaterial({ color: new T.Color(5, 0.15, 0.05) });
const led = new T.MeshBasicMaterial({ color: new T.Color(5, 4.5, 3.7) });
export class RoverView {
  readonly group = new T.Group();
  readonly lamps = new T.Group();
  readonly brakes = new T.Group();
  private tyres: T.Mesh[] = [];
  private spin = 0;
  constructor(hue: number, ghost?: T.MeshBasicMaterial) {
    const mat = ghost ?? machineMaterial(hue);
    const body = new T.Mesh(machineGeometry("rover_body"), mat);
    this.group.add(body, this.lamps, this.brakes);
    for (const [x, z] of wheels) {
      const m = new T.Mesh(machineGeometry("rover_wheel"), mat);
      m.position.set(x, 0.54, z);
      this.tyres.push(m);
      this.group.add(m);
    }
    if (ghost) return;
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    const glass = new T.Mesh(pane, tint);
    glass.position.set(0, 1.71, -1.09);
    glass.scale.set(1.62, 0.85, 1);
    glass.rotation.x = 0.42;
    this.group.add(glass);
    const bar = new T.Mesh(lens, led);
    bar.scale.set(1.36, 0.065, 0.032);
    bar.position.set(0, 2.24, -1.07);
    this.lamps.add(bar);
    for (const i of [-1, 1]) {
      const side = new T.Mesh(pane, tint);
      side.rotation.y = Math.PI / 2;
      side.scale.set(1.4, 0.66, 1);
      side.position.set(0.83 * i, 1.75, -0.22);
      this.group.add(side);
      const front = new T.Mesh(lens, led),
        rear = new T.Mesh(lens, red);
      front.scale.set(0.37, 0.13, 0.04);
      front.position.set(i * 0.68, 1.15, -2.14);
      rear.scale.set(0.24, 0.3, 0.04);
      rear.position.set(i * 0.74, 1.14, 2.08);
      this.lamps.add(front);
      this.brakes.add(rear);
    }
  }
  update(r: RoverState, dt: number, local: boolean, road?: Road) {
    const g = this.group,
      k = local || !g.visible ? 1 : 1 - Math.exp(-14 * dt);
    g.visible = true;
    g.position.lerp(new T.Vector3(r.x, r.y, r.z), k);
    g.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(r.pitch, r.yaw, r.roll, "YXZ")), k);
    this.lamps.visible = r.lights;
    this.brakes.visible = r.braking;
    this.spin -= (r.speed * dt) / 0.54;
    this.tyres.forEach((m, i) => {
      m.rotation.set(this.spin, i < 2 ? r.steer * 0.52 : 0, 0, "YXZ");
      if (!road) return;
      const p = new T.Vector3(m.position.x, 0, m.position.z).applyQuaternion(g.quaternion).add(g.position);
      const dy = height(road, p.x, p.z, r.y) - p.y;
      m.position.y = 0.54 + T.MathUtils.clamp(dy, -0.19, 0.19);
    });
  }
}
// Reuse a pair of beams across nearby vehicles as they enter and leave range.
export class Headlights {
  private beams = [-1, 1].map((i) => {
    const l = new T.SpotLight(0xfff2da, 0, 55, 0.34, 0.78, 1.12);
    l.position.set(i * 0.68, 1.15, -2.22);
    l.target.position.set(i * 2, -1, -22);
    return l;
  });
  constructor(private scene: T.Scene) {
    this.attach();
  }
  attach(view?: { group: T.Group }) {
    const parent = view?.group ?? this.scene;
    for (const l of this.beams) {
      l.intensity = view ? 115 : 0;
      if (l.parent !== parent) parent.add(l, l.target);
    }
  }
}
