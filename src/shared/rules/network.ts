import { MACHINES } from "../data/machines";
import { dischargeRate } from "../grid/electric";
import type { CableState, MachineState } from "../net/protocol";
import { drawOf } from "../overclock/overclock";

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

/** The cables that carry power now: all but those ending on an open power switch (it cuts its sector off). */
export function liveCables(machines: ReadonlyMap<number, Pick<MachineState, "open">>, cables: Iterable<CableState>) {
  return [...cables].filter((c) => !machines.get(c.a)?.open && !machines.get(c.b)?.open);
}

/** Machines that draw power (each its own `drawKW`): extractors, smelters… */
export const isConsumer = (m: Pick<MachineState, "type">) => MACHINES[m.type].drawKW > 0;
/** Fuel-free supply available before dispatching thermal generators. */
export const isRenewable = (m: Pick<MachineState, "type">) =>
  m.type === "geothermal" || m.type === "hydro" || isSolar(m);
export const isSolar = (m: Pick<MachineState, "type">) => m.type === "solar";
/** Poles and high-voltage towers: they only carry the line (and show whether it has power). */
export const isPole = (m: Pick<MachineState, "type">) =>
  m.type === "pole" ||
  m.type === "power_tower" ||
  m.type === "substation" ||
  m.type === "breaker" ||
  m.type === "transformer" ||
  m.type === "grid_socket" ||
  m.type === "control_room";
/** Batteries: store what the network has to spare and give it back when it falls short. */
export const isBattery = (m: Pick<MachineState, "type">) => m.type === "battery" || m.type === "battery_bank";
/** Machines that burn fuel for power (each its own `outputKW`): generators and steam turbines. */
export const isGenerator = (m: Pick<MachineState, "type">) =>
  MACHINES[m.type].outputKW > 0 && !isRenewable(m) && !isBeam(m);
/** Beam receivers: they give what the crown has sent them (shared/horizon/receiver.ts), before any fuel burns. */
export const isBeam = (m: Pick<MachineState, "type">) => m.type === "beam_receiver";

/** What a network holds and does, for the wrist-menu pages. */
export interface NetworkStats {
  generators: number;
  consumers: number;
  poles: number;
  solars: number;
  batteries: number;
  /** Output available now (kW): generators with fuel, panels in the sun, batteries with charge. */
  capacityKW: number;
  /** Power given right now (kW): generators', panels' and discharging batteries' (charging included in theirs). */
  usedKW: number;
  /** Power the running machines ask for (kW): above `capacityKW` they all slow down. */
  demandKW: number;
  dispatchedKW?: number;
  /** Energy in the batteries, and what they can hold (MJ). */
  storedMJ: number;
  storeMJ: number;
}

/** Share of the demand the network covers (1 = everyone at full speed). */
export function coverage(s: Pick<NetworkStats, "capacityKW" | "demandKW" | "dispatchedKW">) {
  const live = s.dispatchedKW ?? s.demandKW;
  return live > 0 ? Math.min(1, s.capacityKW / live) : 1;
}

export function networkStats(members: MachineState[]): NetworkStats {
  const s: NetworkStats = {
    ...{ generators: 0, consumers: 0, poles: 0, solars: 0, batteries: 0 },
    ...{ capacityKW: 0, usedKW: 0, demandKW: 0, storedMJ: 0, storeMJ: 0 },
  };
  for (const m of members) {
    const def = MACHINES[m.type];
    if (isRenewable(m)) {
      if (isSolar(m)) s.solars++;
      else s.generators++;
      s.capacityKW += m.flow ?? 0;
      s.usedKW += m.load * def.outputKW;
    } else if (isBattery(m)) {
      s.batteries++;
      s.storedMJ += m.charge ?? 0;
      s.storeMJ += def.capacity;
      if (!m.adrift && (m.charge ?? 0) > 0) s.capacityKW += dischargeRate(m);
      s.usedKW += Math.max(0, -(m.flow ?? 0)); // what it gives (charging is drawn from the others' output)
    } else if (isBeam(m)) {
      s.generators++;
      s.capacityKW += m.beamKW ?? 0; // what the crown is sending it now
      s.usedKW += m.flow ?? 0;
    } else if (isGenerator(m)) {
      s.generators++;
      if (m.powered) s.capacityKW += def.outputKW;
      s.usedKW += m.load * def.outputKW;
    } else if (isPole(m)) s.poles++;
    else if (isConsumer(m)) {
      s.consumers++;
      if (m.working) s.demandKW += drawOf(m); // cores included
    }
  }
  const cut = members.reduce((kw, m) => kw + (m.cutKW ?? 0), 0);
  if (cut) {
    s.dispatchedKW = s.demandKW;
    s.demandKW += cut;
  }
  return s;
}
