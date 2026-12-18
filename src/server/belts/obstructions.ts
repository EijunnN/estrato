import type { BeltState, MachineState } from "../../shared/net/protocol";
import { type Obstructed, overlap } from "../../shared/routing/beltCollision";
import { routePath } from "../../shared/routing/route";
import { type BeltPath, beltPath, type Heightfield } from "../../shared/rules/beltCurve";
import { portEnd } from "../../shared/rules/belts";

// Installed runs are immutable. Removing the belt also releases its cached geometry.
const paths = new WeakMap<BeltState, BeltPath>();
export function obstructions(
  world: Heightfield,
  machines: Map<number, MachineState>,
  belts: Map<number, BeltState>,
  skip?: number,
): Obstructed {
  return (path, ends) => {
    for (const b of belts.values()) {
      if (b.id === skip) continue;
      let laid = paths.get(b);
      if (!laid) {
        const from = machines.get(b.from),
          to = machines.get(b.to);
        if (!from || !to) continue;
        const a = portEnd(from, b.fromPort, world),
          z = portEnd(to, b.toPort, world);
        if (!a || !z) continue;
        laid = routePath(a, z, world, b.style) ?? beltPath(a, z, world);
        paths.set(b, laid);
      }
      if (overlap(path, ends, laid, b)) return true;
    }
    return false;
  };
}
