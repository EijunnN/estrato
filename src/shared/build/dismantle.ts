import { pipeItem } from "../../shared/hydraulics/lines";
import type { ItemId } from "../data/items";
import { MACHINES } from "../data/machines";
import { BELT_ITEM, beltTier } from "../data/ports";
import type { StructureState } from "../data/structures";
import type { BeltState, CableState, Inventory, MachineState, PipeState } from "../net/protocol";
import type { Heightfield } from "../rules/beltCurve";
import { carriesAnother } from "../stacking/stacks";
import type { RailState } from "../trains/rails";
export const LIMIT = 40;
export const kinds = ["cable", "belt", "pipe", "rail", "machine", "structure"] as const;
export type Target = { kind: (typeof kinds)[number]; id: number };
export const key = (t: Target) => `${t.kind}:${t.id}`;
export interface Site {
  machine: Map<number, MachineState>;
  structure: Map<number, StructureState>;
  cable: Map<number, CableState>;
  belt: Map<number, BeltState>;
  pipe: Map<number, PipeState>;
  rail: Map<number, RailState>;
}
export function removal(site: Site, targets: Target[], ground: Heightfield) {
  const ids = {
    cable: new Set<number>(),
    belt: new Set<number>(),
    pipe: new Set<number>(),
    rail: new Set<number>(),
    machine: new Set<number>(),
    structure: new Set<number>(),
  };
  const refund: Inventory = {};
  const add = (i: ItemId, n = 1) => {
    refund[i] = (refund[i] ?? 0) + n;
  };
  for (const { kind, id } of targets) ids[kind].add(id);
  // Close over incident links once, including shared spans between two selected machines.
  for (const kind of ["cable", "belt", "pipe", "rail"] as const) {
    const supports = new Set<number>(),
      remaining = new Set<number>();
    for (const line of site[kind].values()) {
      const [a, b] = "from" in line ? [line.from, line.to] : [line.a, line.b];
      if (!ids[kind].has(line.id) && !ids.machine.has(a) && !ids.machine.has(b)) {
        remaining.add(a).add(b);
        continue;
      }
      ids[kind].add(line.id);
      supports.add(a).add(b);
      if ("from" in line) {
        add(BELT_ITEM[beltTier(line.tier)], line.cost);
        for (const it of line.items) add(it.item);
      } else add(kind === "pipe" ? pipeItem(site.pipe.get(line.id)?.grade) : kind, line.cost);
    }
    const support = { cable: null, belt: "support", pipe: "pipe_support", rail: "rail_pillar" }[kind];
    for (const id of supports) {
      const m = site.machine.get(id);
      if (m && m.type === support && !remaining.has(id) && !carriesAnother(m, site.machine.values(), ground))
        ids.machine.add(id);
    }
  }
  for (const id of ids.machine) {
    const m = site.machine.get(id)!;
    add(MACHINES[m.type].item);
    for (const [i, n] of contents(m)) add(i, n);
  }
  const structures = [...ids.structure]
    .map((id) => site.structure.get(id)!)
    .sort((a, b) => b.y - a.y || Number(a.type === "foundation") - Number(b.type === "foundation"));
  for (const s of structures) add(s.type);
  return { ids, refund, structures };
}
/** Everything inside a machine, as it goes back to whoever dismantles it. */
export function contents(m: MachineState): Array<[ItemId, number]> {
  const out: Array<[ItemId, number]> = [];
  if (m.stored >= 1 && m.ore) out.push([m.ore, Math.floor(m.stored)]);
  if (m.hasDrone) out.push(["drone", 1]);
  if (m.overclock) out.push(["overclock_core", m.overclock]);
  for (const inv of [m.fuel, m.input, m.output, m.items])
    for (const [item, n] of Object.entries(inv) as [ItemId, number][]) if (n > 0) out.push([item, n]);
  return out;
}
