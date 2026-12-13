import * as T from "three";
import { isLab, type Science } from "../../shared/physics/catalog";
import { isPlant, type Plant } from "../../shared/physics/energy";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { PlantFx } from "./PlantFx";

// One shared, broken filament across the magnetic gap. Rotating it with the field
// keeps its endpoints attached to the rings without dynamic vertex uploads.
function filament() {
  const points: T.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const envelope = Math.sin(u * Math.PI);
    points.push(new T.Vector3(envelope * 0.14 * Math.cos(i * 17), u - 0.5, envelope * 0.12 * Math.sin(i * 9)));
  }
  return new T.BufferGeometry().setFromPoints(points);
}
const arc = filament();
// The four optical heads focus on the same die. Batch all rays into one draw.
const rays = new T.BufferGeometry().setFromPoints(
  [-0.7, 0.7].flatMap((x) => [-0.7, 0.7].flatMap((z) => [new T.Vector3(x, 4.65, z), new T.Vector3(0, 3.55, 0)])),
);
const laser = new T.LineBasicMaterial({ color: new T.Color(1.7, 4, 2.4) });
const light = new T.LineBasicMaterial({
  color: new T.Color(2.4, 1.3, 5),
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
});

const rate = {
  deep_drill: 3.1,
  cooling_tower: 4.7,
  cryostat: 0.7,
  accelerator: 4,
  containment: 0.51,
  quantum_fab: 1.11,
};
export class LabFx {
  private beam?: T.Line;
  private optics?: T.LineSegments;
  private plant?: PlantFx;
  private constructor(
    private type: Science | Plant,
    private rotor: T.Mesh,
    body: T.Mesh | null,
    group: T.Group,
    live: boolean,
  ) {
    if (!live) return;
    if (isPlant(type) && body) {
      this.plant = new PlantFx(type, rotor, body, group);
      return;
    }
    if (type === "quantum_fab") {
      this.optics = new T.LineSegments(rays, laser);
      group.add(this.optics);
    }
    if (type !== "accelerator" && type !== "containment") return;
    const bolt = new T.Line(arc, light);
    this.beam = bolt;
    bolt.scale.y = type === "accelerator" ? 2.18 : 2.72;
    bolt.position.set(0, 3.55, type === "accelerator" ? 2.71 : 1.04);
    const field = new T.Group();
    field.add(bolt);
    group.add(field);
  }
  static for(type: string, part: (id: MachinePart) => T.Mesh, group: T.Group, override?: T.Material) {
    return isLab(type) || isPlant(type)
      ? new LabFx(type, part(`${type}_rotor`), isPlant(type) ? part(`${type}_body`) : null, group, !override)
      : null;
  }
  apply(look: MachineLook, dt: number, time: number, spin: number) {
    if (this.plant) return this.plant.apply(look, dt, time);
    if (isPlant(this.type)) return; // a hologram: the model at rest
    this.rotor.rotation.y = spin * rate[this.type];
    if (this.optics) this.optics.visible = look.working && Math.sin(time * 4) > -0.8;
    if (this.type === "containment" || this.type === "quantum_fab") this.rotor.position.y = Math.sin(spin * 2.7) * 0.12;
    if (!this.beam) return;
    this.beam.visible = look.working && Math.sin(time * 6.4) + Math.sin(time * 17) > 0.38;
    if (this.beam.visible) {
      this.beam.parent!.rotation.y = spin * 4;
      this.beam.rotation.y = Math.floor(time * 24) * 2.4;
    }
  }
  dispose() {
    this.plant?.dispose();
    this.optics?.removeFromParent();
    this.beam?.parent?.removeFromParent();
  }
}
