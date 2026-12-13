import * as T from "three";
import { machinePorts } from "../../shared/data/ports";
import type { MachineState } from "../../shared/net/protocol";
import { type Heightfield, portWorld, type Vec3 } from "../../shared/rules/beltCurve";
import { machineGroundY } from "../../shared/rules/placement";

type Base = Pick<MachineState, "x" | "z" | "rot" | "type" | "y" | "reversed" | "floors">;
type Match = { offset: number; start: Vec3; end: Vec3; port: boolean };
export function alignment(hand: Base, machines: Iterable<Base>, ground: Heightfield, tolerance = 0.38) {
  const best: Partial<Record<"x" | "z", Match>> = {};
  const y = machineGroundY(hand, ground);
  const ports = (m: Base, h: number) => machinePorts(m).map((p) => portWorld(m, p, h));
  const own = ports(hand, y);
  const check = (start: Vec3, end: Vec3, port: boolean) => {
    for (const axis of ["x", "z"] as const) {
      const offset = start[axis] - end[axis],
        d = Math.abs(offset),
        prev = best[axis];
      if (d > tolerance || (prev && Math.abs(prev.offset) <= d + 1e-6)) continue;
      best[axis] = { start, end, offset, port };
    }
  };
  for (const m of machines) {
    if (Math.hypot(m.x - hand.x, m.z - hand.z) > 24) continue;
    const h = machineGroundY(m, ground);
    if (Math.abs(h - y) >= 2) continue;
    check({ x: m.x, z: m.z, y: h }, { x: hand.x, z: hand.z, y }, false);
    for (const a of ports(m, h)) for (const b of own) if (Math.abs(a.y - b.y) < 2) check(a, b, true);
  }
  return best;
}
export class AlignmentGuides {
  private lines = [false, true].map(
    () =>
      new T.Mesh(
        new T.BoxGeometry(1, 1, 1),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0.86, depthTest: false, depthWrite: false }),
      ),
  );
  constructor(parent: T.Group) {
    parent.add(...this.lines);
    this.clear();
  }
  clear() {
    for (const l of this.lines) l.visible = false;
  }
  get axes() {
    return this.lines
      .map((l) => (l.visible ? "1" : "0"))
      .join("")
      .replace(/^0+$/, "");
  }
  snap(hand: Base, machines: Iterable<Base>, world: Heightfield, disabled: boolean, tolerance?: number) {
    this.clear();
    const best = disabled ? {} : alignment(hand, machines, world, tolerance);
    const dx = best.x?.offset ?? 0,
      dz = best.z?.offset ?? 0;
    Object.values(best).forEach(({ start, end, port }, i) => {
      const line = this.lines[i],
        x = end.x + dx,
        z = end.z + dz;
      const y = machineGroundY(hand, world);
      line.position.set((start.x + x) / 2, y + 0.07, (start.z + z) / 2);
      line.scale.set(0.048, 0.032, Math.hypot(start.x - x, start.z - z));
      line.rotation.y = Math.atan2(start.x - x, start.z - z);
      line.material.color.set(port ? 0x37ff80 : 0x2ceaff).multiplyScalar(2);
      line.visible = true;
      line.renderOrder = 9;
    });
    return { x: hand.x + dx, z: hand.z + dz, aligned: !!best.x || !!best.z };
  }
}
