import { MIN_WATER } from "../../shared/control/status";
import { POWER } from "../../shared/data/constants";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { MIN_SUPPLY } from "../../shared/industry/contracts";
import type { MachineState } from "../../shared/net/protocol";
import { drawOf } from "../../shared/overclock/overclock";
import { fuelsFor, WASTE, wasteFull } from "../../shared/refining/machines";
import { isBattery, isBeam, isConsumer, isGenerator, isPole, isSolar } from "../../shared/rules/network";
import { MAKERS } from "../../shared/rules/production";
import { thermalTick } from "../physics/thermal";
import { runConsumer, wantsPower } from "./consumers";

export { FUELS } from "../../shared/refining/machines";
/** A turbine runs only with at least this much water in its boiler, a reactor with this much cooling water (L). */
export { MIN_WATER };

/** How the simulation tells what changed (to broadcast it) and sets the flags players see. */
export interface PowerOut {
  produced?(item: ItemId, n: number): void;
  speed?(): number;
  running?: number;
  dirty(id: number): void;
  set<K extends "powered" | "working" | "load">(m: MachineState, key: K, value: MachineState[K]): void;
}

const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);

/**
 * One power network for `dt` seconds, in order of priority:
 *  1. solar panels cover the demand first (free: by day they spare the generators' fuel and water), then beam
 *     receivers, with the energy the crown has already sent them (it leaves their charge as it is used);
 *  2. generators, turbines and reactors with fuel (and water) cover the rest;
 *  3. what is left over charges the batteries with room, up to CHARGE_KW each, shared by how much each can take
 *     (generators burn for that too, never for nothing);
 *  4. if the demand is still not met, batteries with charge give up to DISCHARGE_KW each before the machines slow down.
 * `extra`: power something outside the machines asks of this network (kW: a capsule's socket); it shares the supply
 * like any consumer. Returns the share of the demand that was met (0..1).
 */
export function runNetwork(members: MachineState[], dt: number, sun: number, out: PowerOut, extra = 0): number {
  // Keep the wiring intact, but isolate equipment on unsupported decks before allocating any power.
  if (members.some((m) => m.adrift)) {
    for (const m of members) {
      if (!m.adrift) continue;
      out.set(m, "working", false);
      out.set(m, "powered", false);
      out.set(m, "load", 0);
      if (isBattery(m) || isSolar(m)) flow(m, 0, out);
    }
    members = members.filter((m) => !m.adrift);
  }
  const consumers = members.filter(isConsumer);
  const wanting = consumers.filter(wantsPower);
  const demand = sum(wanting, drawOf) + extra; // cores make a machine draw more (overclock.ts)
  const panels = members.filter(isSolar);
  const batteries = members.filter(isBattery);
  const takes = (b: MachineState) => Math.min(POWER.CHARGE_KW, ((POWER.BATTERY_MJ - (b.charge ?? 0)) * 1000) / dt);
  const gives = (b: MachineState) => Math.min(POWER.DISCHARGE_KW, ((b.charge ?? 0) * 1000) / dt);
  const room = sum(batteries, takes);
  const stock = sum(batteries, gives);

  const solar = sun * sum(panels, (p) => MACHINES[p.type].outputKW);
  const beams = members.filter(isBeam);
  const lends = (b: MachineState) => (dt > 0 ? Math.min(b.beamKW ?? 0, ((b.charge ?? 0) * 1000) / dt) : 0);
  const beam = sum(beams, lends);
  const gens = members.filter(isGenerator);
  const fueled = gens.filter((g) => refuel(g, demand + room > solar + beam, out));
  const capacity = sum(fueled, (g) => MACHINES[g.type].outputKW);

  const solarToDemand = Math.min(solar, demand);
  const beamToDemand = Math.min(beam, demand - solarToDemand);
  const genToDemand = Math.min(capacity, demand - solarToDemand - beamToDemand);
  const fromBatteries = Math.min(stock, demand - solarToDemand - beamToDemand - genToDemand);
  const solarToCharge = Math.min(solar - solarToDemand, room);
  const beamToCharge = Math.min(beam - beamToDemand, room - solarToCharge);
  const genToCharge = Math.min(capacity - genToDemand, room - solarToCharge - beamToCharge);
  const charging = solarToCharge + beamToCharge + genToCharge;
  for (const b of beams) {
    const kw = beam > 0 ? (beamToDemand + beamToCharge) * (lends(b) / beam) : 0;
    b.charge = Math.max(0, (b.charge ?? 0) - (kw * dt) / 1000);
    out.set(b, "powered", lends(b) > 0 || kw > 0);
    out.set(b, "working", kw > 0.5);
    flow(b, Math.round(kw), out);
  }

  burn(gens, fueled, capacity, genToDemand + genToCharge, dt, out);
  const solarUsed = solarToDemand + solarToCharge;
  for (const p of panels) {
    const def = MACHINES[p.type];
    const kw = def.outputKW * sun;
    out.set(p, "load", Math.round((solar > 0 ? (solarUsed * (kw / solar)) / def.outputKW : 0) * 50) / 50);
    out.set(p, "powered", kw > 0);
    out.set(p, "working", solarUsed > 0);
    flow(p, Math.round(kw), out);
  }
  for (const b of batteries) {
    const kw =
      charging > 0 ? charging * (takes(b) / room) : fromBatteries > 0 ? -fromBatteries * (gives(b) / stock) : 0;
    const before = Math.round((b.charge ?? 0) * 2);
    b.charge = Math.min(POWER.BATTERY_MJ, Math.max(0, (b.charge ?? 0) + (kw * dt) / 1000));
    if (Math.round(b.charge * 2) !== before) out.dirty(b.id);
    out.set(b, "powered", b.charge > 0);
    out.set(b, "working", Math.abs(kw) > 0.5);
    flow(b, Math.round(kw), out);
  }

  const supplied = solarToDemand + beamToDemand + genToDemand + fromBatteries;
  const available = solar + beam + capacity + stock;
  const factor = available > 0 ? (demand > 0 ? supplied / demand : 0) : -1;
  for (const m of consumers) {
    const working = factor > 0 && wanting.includes(m);
    out.set(m, "powered", factor >= 0);
    out.set(m, "working", working);
    if (working && factor >= MIN_SUPPLY && MAKERS.has(m.type)) out.running = (out.running ?? 0) + 1;
    const speed = m.type === "manufacturer" ? (out.speed?.() ?? 1) : 1;
    if (working && runConsumer(m, factor, dt * speed, out.produced)) out.dirty(m.id);
    if (m.type === "cooling_tower") out.set(m, "load", working ? factor : 0);
    if (dt > 0 && thermalTick(m, dt, Math.max(0, factor))) out.dirty(m.id);
    if (m.tripped) out.set(m, "working", false);
  }
  for (const m of members) {
    if (!isPole(m)) continue;
    out.set(m, "powered", available > 0);
    out.set(m, "working", supplied + charging > 0);
  }
  return Math.max(0, factor);
}

/**
 * Generators: each burns fuel for its part of what they give (a turbine half as much per kW: fuelEfficiency 2), and a
 * turbine or reactor boils its water as it does.
 */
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
    if (def.tank > 0 && load > 0) {
      const was = Math.floor(g.water);
      g.water = Math.max(0, g.water - def.rate * load * dt);
      if (Math.floor(g.water) !== was) out.dirty(g.id);
    }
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

/**
 * Make sure a generator has something burning if it is needed; true if it can run: fuel (fuel rods for a reactor), and
 * water for a turbine or reactor (without cooling water a reactor shuts down safely: no power, nothing burns). A
 * reactor whose waste buffer is full burns out its rod and then stops, until some waste is taken away.
 */
function refuel(g: MachineState, needed: boolean, out: PowerOut): boolean {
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
