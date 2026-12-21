import { MIN_WATER } from "../../shared/control/status";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { chargeRate, dischargeRate, geothermalKW } from "../../shared/grid/electric";
import { tide } from "../../shared/hydro/tide";
import { MIN_SUPPLY } from "../../shared/industry/contracts";
import type { MachineState } from "../../shared/net/protocol";
import { drawOf } from "../../shared/overclock/overclock";
import { isBurner, isPlant } from "../../shared/petro/types";
import { fuelsFor, WASTE, wasteFull } from "../../shared/refining/machines";
import { isBattery, isBeam, isConsumer, isGenerator, isPole, isRenewable } from "../../shared/rules/network";
import { MAKERS } from "../../shared/rules/production";
import { allocate } from "../grid/dispatch";
import { boil, ignite } from "../petro/burner";
import { thermalTick } from "../physics/thermal";
import { runConsumer, wantsPower } from "./consumers";

export { FUELS } from "../../shared/refining/machines";
export { MIN_WATER }; // a turbine's boiler or a reactor's cooling loop runs with at least this much water (L)
/** How the simulation tells what changed (to broadcast it) and sets the flags players see. */
export interface PowerOut {
  produced?(item: ItemId, n: number): void;
  gave?: import("../petro/process").Gave;
  speed?(): number;
  burned?(g: MachineState, kJ: number): unknown; // a generator gave `kJ` (kW × s) this tick
  running?: number;
  eligible?: (m: MachineState) => boolean;
  dirty(id: number): void;
  set<K extends "powered" | "working" | "load">(m: MachineState, key: K, value: MachineState[K]): void;
}

const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);
/**
 * Serve demand from tides and sunlight, then beam receivers, then fueled generators.
 * Charge batteries with the surplus or discharge them to cover a deficit before slowing consumers.
 * External loads (capsules and ports) get the same share of requested power as ordinary machines.
 * Returns the fraction supplied.
 */
export function runNetwork(
  members: MachineState[],
  dt: number,
  sun: number,
  out: PowerOut,
  extra = 0,
  day = 0,
): number {
  // Keep the wiring intact, but isolate equipment on unsupported decks before allocating any power.
  if (members.some((m) => m.adrift)) {
    for (const m of members) {
      if (!m.adrift) continue;
      out.set(m, "working", false);
      out.set(m, "powered", false);
      out.set(m, "load", 0);
      if (isBattery(m) || isRenewable(m)) flow(m, 0, out);
    }
    members = members.filter((m) => !m.adrift);
  }
  const consumers = members.filter(isConsumer);
  const wanting = consumers.filter(wantsPower);
  const requested = sum(wanting, drawOf) + extra; // cores make a machine draw more (overclock.ts)
  const renewables = members.filter(isRenewable);
  const batteries = members.filter(isBattery);
  const takes = (b: MachineState) =>
    Math.min(chargeRate(b), ((MACHINES[b.type].capacity - (b.charge ?? 0)) * 1000) / dt);
  const gives = (b: MachineState) => Math.min(dischargeRate(b), ((b.charge ?? 0) * 1000) / dt);
  const room = sum(batteries, takes);
  const stock = sum(batteries, gives);

  const availableKW = (p: MachineState) =>
    p.type === "geothermal"
      ? geothermalKW(p.x, p.z)
      : MACHINES[p.type].outputKW * (p.type === "hydro" ? tide(day) : sun);
  const renewable = sum(renewables, availableKW);
  const beams = members.filter(isBeam);
  const lends = (b: MachineState) => (dt > 0 ? Math.min(b.beamKW ?? 0, ((b.charge ?? 0) * 1000) / dt) : 0);
  const beam = sum(beams, lends);
  const gens = members.filter(isGenerator);
  const fueled = gens.filter((g) => refuel(g, requested + room > renewable + beam, out));
  const capacity = sum(fueled, (g) => MACHINES[g.type].outputKW);

  const available = renewable + beam + capacity + stock;
  const demand = allocate(members, wanting, requested, available, out, stock, batteries);
  const renewableToDemand = Math.min(renewable, demand);
  const beamToDemand = Math.min(beam, demand - renewableToDemand);
  const genToDemand = Math.min(capacity, demand - renewableToDemand - beamToDemand);
  const fromBatteries = Math.min(stock, demand - renewableToDemand - beamToDemand - genToDemand);
  const renewableToCharge = Math.min(renewable - renewableToDemand, room);
  const beamToCharge = Math.min(beam - beamToDemand, room - renewableToCharge);
  const genToCharge = Math.min(capacity - genToDemand, room - renewableToCharge - beamToCharge);
  const charging = renewableToCharge + beamToCharge + genToCharge;
  for (const b of beams) {
    const kw = beam > 0 ? (beamToDemand + beamToCharge) * (lends(b) / beam) : 0;
    b.charge = Math.max(0, (b.charge ?? 0) - (kw * dt) / 1000);
    out.set(b, "powered", lends(b) > 0 || kw > 0);
    out.set(b, "working", kw > 0.5);
    flow(b, Math.round(kw), out);
  }

  burn(gens, fueled, capacity, genToDemand + genToCharge, dt, out);
  const renewableUsed = renewableToDemand + renewableToCharge;
  for (const p of renewables) {
    const def = MACHINES[p.type];
    const kw = availableKW(p);
    const used = renewable > 0 ? renewableUsed * (kw / renewable) : 0;
    out.set(
      p,
      "load",
      p.type !== "solar" ? Math.round(used) / def.outputKW : Math.round((used / def.outputKW) * 50) / 50,
    );
    out.set(p, "powered", kw > 0);
    out.set(p, "working", kw > 0 && renewableUsed > 0);
    flow(p, Math.round(kw), out);
  }
  for (const b of batteries) {
    const kw =
      charging > 0 ? charging * (takes(b) / room) : fromBatteries > 0 ? -fromBatteries * (gives(b) / stock) : 0;
    const before = Math.round((b.charge ?? 0) * 2);
    b.charge = Math.min(MACHINES[b.type].capacity, Math.max(0, (b.charge ?? 0) + (kw * dt) / 1000));
    if (Math.round(b.charge * 2) !== before) out.dirty(b.id);
    out.set(b, "powered", b.charge > 0);
    out.set(b, "working", Math.abs(kw) > 0.5);
    flow(b, Math.round(kw), out);
  }

  const supplied = renewableToDemand + beamToDemand + genToDemand + fromBatteries;
  const factor = available > 0 ? (demand > 0 ? supplied / demand : 0) : -1;
  const active = new Set(wanting);
  for (const m of consumers) {
    const share = m.shed ? -1 : factor;
    const working = share > 0 && active.has(m);
    out.set(m, "powered", share >= 0);
    out.set(m, "working", working);
    if (working && factor >= MIN_SUPPLY && (out.eligible ? out.eligible(m) : MAKERS.has(m.type) || isPlant(m.type)))
      out.running = (out.running ?? 0) + 1;
    const speed = m.type === "manufacturer" ? (out.speed?.() ?? 1) : 1;
    if (working && runConsumer(m, factor, dt * speed, out.produced, out.gave)) out.dirty(m.id);
    if (m.type === "cooling_tower") out.set(m, "load", working ? factor : 0);
    if (dt > 0 && thermalTick(m, dt, Math.max(0, share))) out.dirty(m.id);
    if (m.tripped) out.set(m, "working", false);
  }
  for (const m of members) {
    if (!isPole(m)) continue;
    out.set(m, "powered", !m.shed && available > 0);
    out.set(m, "working", !m.shed && supplied + charging > 0);
  }
  return Math.max(0, factor);
}

function burn(
  gens: MachineState[],
  fueled: MachineState[],
  capacity: number,
  given: number,
  dt: number,
  out: PowerOut,
) {
  for (const g of gens) {
    const def = MACHINES[g.type];
    const part = fueled.includes(g) && capacity > 0 ? given * (def.outputKW / capacity) : 0;
    const before = Math.round(g.burn);
    const lit = g.burn > 0;
    if (part > 0) g.burn = Math.max(0, g.burn - (part / 1000 / def.fuelEfficiency) * dt);
    // A reactor's spent rod stays in its waste buffer (refuel takes no new rod once that is full).
    if (lit && g.burn <= 0 && g.type === "reactor") g.output[WASTE.ITEM] = (g.output[WASTE.ITEM] ?? 0) + 1;
    if (Math.round(g.burn) !== before) out.dirty(g.id);
    const load = part / def.outputKW;
    // A turbine boils water as it burns, a reactor turns its cooling water to steam: `rate` L/s at full load.
    if (def.tank > 0 && load > 0 && boil(g, def.rate * load * dt)) out.dirty(g.id);
    if (part > 0) out.burned?.(g, part * dt);
    if (Math.abs(load - g.load) > 0.04 || (load === 0) !== (g.load === 0)) out.set(g, "load", load);
    out.set(g, "powered", fueled.includes(g));
    out.set(g, "working", part > 0);
  }
}
/** A panel's or battery's power now, sent when it changes by a kW or more. */
function flow(m: MachineState, kw: number, out: PowerOut) {
  if (m.flow === kw) return;
  m.flow = kw;
  out.dirty(m.id);
}

function refuel(g: MachineState, needed: boolean, out: PowerOut): boolean {
  if (isBurner(g.type)) return ignite(g, needed, out.dirty);
  if (MACHINES[g.type].tank > 0 && g.water < MIN_WATER) return false;
  const fuels = fuelsFor(g.type);
  const clogged = wasteFull(g);
  if (g.burn <= 0 && needed && !clogged) {
    const next = fuels.find((f) => (g.fuel[f] ?? 0) > 0);
    if (next) {
      g.fuel[next] = (g.fuel[next] ?? 0) - 1;
      g.burn = ITEMS[next].fuelMJ ?? 0;
      out.dirty(g.id);
    }
  }
  return g.burn > 0 || (!clogged && fuels.some((f) => (g.fuel[f] ?? 0) > 0));
}
