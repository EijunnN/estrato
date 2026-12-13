import { ANCHOR } from "../../shared/gravity/levitation";
import type { BeltState, MachineState } from "../../shared/net/protocol";

/** The room's belts as the gravity system needs them: all of them, and a way to tell everyone one changed. */
export interface Conduits {
  all: Iterable<BeltState>;
  publish(b: BeltState): void;
}

/**
 * Gravitational conduits (belt tier 3) fly their cargo only with a working anchor within reach of either end; without
 * one they carry it at plain belt speed (`slow`), so a power cut never strands a line. Returns the metres of conduit
 * each anchor drives.
 */
export function driveConduits(
  belts: Conduits,
  anchors: MachineState[],
  machine: (id: number) => MachineState | undefined,
) {
  const metres = new Map<number, number>();
  const live = anchors.filter((a) => a.working);
  for (const b of belts.all) {
    if (b.tier !== 3) continue;
    const ends = [machine(b.from), machine(b.to)].filter((m): m is MachineState => !!m);
    const near = (a: MachineState) => ends.some((m) => Math.hypot(m.x - a.x, m.z - a.z) <= ANCHOR.RANGE);
    const driver = live.find(near);
    if (driver) metres.set(driver.id, (metres.get(driver.id) ?? 0) + b.length);
    if (!driver === !!b.slow) continue;
    if (driver) delete b.slow;
    else b.slow = true;
    belts.publish(b);
  }
  return metres;
}
