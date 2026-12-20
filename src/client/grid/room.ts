import { toWorld } from "../../shared/data/structures";
import type { MachineState } from "../../shared/net/protocol";
import type { CylinderCollider } from "../world/physics/Colliders";

export function controlRoom(m: MachineState, y: number) {
  const cos = Math.cos(m.rot),
    sin = Math.sin(m.rot);
  function part(u: number, v: number, hx: number, hz: number, low: number, high: number): CylinderCollider {
    const [x, z] = toWorld(m, u, v);
    return { x, z, box: { cos, sin, hx, hz }, bottom: y + low, top: y + high, radius: Math.hypot(hx, hz), full: true };
  }
  return [
    part(0, 0, 3, 2.12, -0.8, 0.47),
    part(0, 2.32, 1.74, 0.23, -0.8, 0.32),
    part(0, -1.68, 2.9, 0.45, 0.47, 4),
    part(0, 0, 3.06, 2.13, 3.8, 4.34),
    ...[-1, 1].flatMap((d) => [
      part(d * 2.7, 0, 0.25, 2.1, 0.47, 4),
      part(d * 1.68, -1, 0.42, 0.43, 0.47, 2),
      part(d * 2.3, 1.95, 0.44, 0.17, 0.47, 1.51),
    ]),
  ];
}
