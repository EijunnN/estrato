import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import type { MachineType } from "../../../src/shared/data/machines";
import { FLUID_KINDS, type FluidKind } from "../../../src/shared/fluids/kinds";
import type { MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../buildRig";

export { run } from "../refineRig";

/** A room with machines put straight where the test wants them (placement rules are tested apart). */
export function petroRig(inventory: Parameters<typeof buildRig>[0] = {}) {
  const rig = buildRig(inventory);
  const { machines, pipes } = rig.build;
  let spot = 0;
  /** A machine on its own spot, 40 m from the last (`at`: its height). */
  const put = (type: MachineType, at = 0): MachineState => {
    const m = machines.add(type, 40 * spot++, 500, 0, 0, null);
    m.y = at;
    return m;
  };
  /** A pipe from flange `aSlot` of `a` to flange `bSlot` of `b` (grade 4 unless told: it never limits a test). */
  const pipe = (a: MachineState, b: MachineState, aSlot?: number, bSlot?: number, grade: 1 | 2 | 3 | 4 = 4) =>
    pipes.add(a.id, b.id, 10, 5, undefined, grade, { aSlot, bSlot });
  /** Enough generators full of coal, cabled to every machine given, to run them all flat out. */
  const power = (...list: MachineState[]) => {
    const hub = machines.add("pole", -80, -80, 0, 0, null);
    for (let i = 0; i < 32; i++) {
      const gen = machines.add("generator", -120 - i * 6, -120, 0, 0, null);
      gen.fuel.coal = 200;
      machines.addCable(gen.id, hub.id, 1);
    }
    for (const m of list) machines.addCable(hub.id, m.id, 1);
  };
  return { ...rig, put, pipe, power };
}

/** Litres of `kind` in a set of machines, wherever each keeps them. */
export const litres = (kind: FluidKind, list: Iterable<MachineState>) => {
  let n = 0;
  for (const m of list)
    n += (m.fluids?.[kind] ?? 0) + (m.fluid === kind || (!m.fluid && kind === "water") ? m.water : 0);
  return n;
};
/** Every litre in the room, by fluid. */
export const census = (build: BuildSystem) =>
  Object.fromEntries(FLUID_KINDS.map((k) => [k, litres(k, build.machines.all.values())])) as Record<FluidKind, number>;
