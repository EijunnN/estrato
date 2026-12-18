import type { ItemId } from "../../../../shared/data/items";
import type { CableState, MachineState } from "../../../../shared/net/protocol";
import { speedMult } from "../../../../shared/overclock/overclock";
import { coverage, liveCables, type NetworkStats, networkStats, networks } from "../../../../shared/rules/network";
import { cycleOf, MAKERS } from "../../../../shared/rules/production";

/** The whole colony at a glance: its power over every network, and what it is making. */
export interface ColonyStats {
  capacityKW: number;
  demandKW: number;
  storedMJ: number;
  storeMJ: number;
  /** Networks with something on them (a lone pole counts; a lone machine with no use for power does not). */
  networks: number;
  /** Asking for more than they have. */
  overloaded: number;
  /** Machines asking for power with nothing to give it. */
  unpowered: number;
  /** Items per minute being made right now (cores and power shortages included), most first. */
  production: Array<[ItemId, number]>;
  /** Corona de Horizonte: receivers on the ground and what their networks are taking from the beam. */
  receivers: number;
  beamKW: number;
}

/** Sum the room's networks and makers (smelters, assemblers, refineries, manufacturers). */
export function colonyStats(
  machines: Iterable<MachineState>,
  cables: Iterable<CableState>,
  overload?: (members: MachineState[], stats: NetworkStats) => void,
): ColonyStats {
  const byId = new Map<number, MachineState>();
  for (const m of machines) byId.set(m.id, m);
  const s: ColonyStats = {
    ...{ capacityKW: 0, demandKW: 0, storedMJ: 0, storeMJ: 0 },
    ...{ networks: 0, overloaded: 0, unpowered: 0, production: [], receivers: 0, beamKW: 0 },
  };
  for (const m of byId.values()) {
    if (m.type !== "beam_receiver") continue;
    s.receivers++;
    s.beamKW += m.flow ?? 0;
  }
  const made = new Map<ItemId, number>();
  for (const ids of networks(byId.keys(), liveCables(byId, cables))) {
    const members = ids.map((id) => byId.get(id)).filter((m): m is MachineState => !!m);
    const n = networkStats(members);
    if (n.generators + n.consumers + n.poles + n.solars + n.batteries === 0) continue;
    s.networks++;
    s.capacityKW += n.capacityKW;
    s.demandKW += n.demandKW;
    s.storedMJ += n.storedMJ;
    s.storeMJ += n.storeMJ;
    if (n.consumers > 0 && n.capacityKW <= 0 && members.some((m) => m.working || !m.powered)) s.unpowered++;
    else if (n.demandKW > n.capacityKW + 0.5) {
      s.overloaded++;
      overload?.(members, n);
    }
    const share = coverage(n);
    for (const m of members) {
      const c = m.working && MAKERS.has(m.type) ? cycleOf(m) : undefined;
      if (!c) continue;
      const perMin = (c.makes[1] * 60 * speedMult(m) * share) / c.seconds;
      made.set(c.makes[0], (made.get(c.makes[0]) ?? 0) + perMin);
    }
  }
  s.production = [...made].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return s;
}

/** "840 kW", "1.25 MW". */
export const power = (kw: number) => (Math.abs(kw) >= 1000 ? `${(kw / 1000).toFixed(2)} MW` : `${Math.round(kw)} kW`);
