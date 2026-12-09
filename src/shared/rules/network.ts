import { MACHINES } from "../data/machines";
import type { CableState, MachineState } from "../net/protocol";

/**
 * Power networks: every group of machines joined by cables. Generators in a
 * network pool their output and every machine in it shares the supply.
 */
export function networks(ids: Iterable<number>, cables: Iterable<CableState>): number[][] {
  const parent = new Map<number, number>();
  for (const id of ids) parent.set(id, id);
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r) ?? r;
    parent.set(x, r);
    return r;
  };
  for (const c of cables) {
    if (!parent.has(c.a) || !parent.has(c.b)) continue;
    parent.set(find(c.a), find(c.b));
  }
  const groups = new Map<number, number[]>();
  for (const id of parent.keys()) {
    const r = find(id);
    const g = groups.get(r);
    if (g) g.push(id);
    else groups.set(r, [id]);
  }
  return [...groups.values()];
}

/** Machines that draw power (each its own `drawKW`): extractors, smelters… */
export const isConsumer = (m: Pick<MachineState, "type">) => MACHINES[m.type].drawKW > 0;
/** Machines that make power (each its own `outputKW`): generators and steam turbines. */
export const isGenerator = (m: Pick<MachineState, "type">) => MACHINES[m.type].outputKW > 0;

/** What a network holds and does, for the wrist-menu pages. */
export interface NetworkStats {
  generators: number;
  consumers: number;
  poles: number;
  /** Output available from generators with fuel (kW). */
  capacityKW: number;
  /** Power drawn right now (kW). */
  usedKW: number;
  /** Power the running machines ask for (kW): above `capacityKW` they all slow down. */
  demandKW: number;
}

/** Share of the demand the generators cover (1 = everyone at full speed). */
export const coverage = (s: Pick<NetworkStats, "capacityKW" | "demandKW">) =>
  s.demandKW > 0 ? Math.min(1, s.capacityKW / s.demandKW) : 1;

export function networkStats(members: MachineState[]): NetworkStats {
  const s: NetworkStats = { generators: 0, consumers: 0, poles: 0, capacityKW: 0, usedKW: 0, demandKW: 0 };
  for (const m of members) {
    const def = MACHINES[m.type];
    if (isGenerator(m)) {
      s.generators++;
      if (m.powered) s.capacityKW += def.outputKW;
      s.usedKW += m.load * def.outputKW;
    } else if (m.type === "pole") s.poles++;
    else if (isConsumer(m)) {
      s.consumers++;
      if (m.working) s.demandKW += def.drawKW;
    }
  }
  return s;
}
