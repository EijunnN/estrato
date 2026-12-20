import { MIN_WATER } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { FLUIDS, type FluidKind } from "../../shared/fluids/kinds";
import type { MachineState } from "../../shared/net/protocol";
import { isBurner } from "../../shared/petro/types";

/** A generator fed by pipe draws its fuel in sips worth this many seconds at full output. */
const SIP_SECONDS = 2;

/** The fuels a generator fed by pipe burns (the kinds its first flange takes). */
export const burnerFuels = (g: Pick<MachineState, "type">): readonly FluidKind[] =>
  MACHINES[g.type].fluidPorts?.[0]?.accepts ?? [];

/** The fuel waiting in a burner's tank (undefined: none). */
export const fuelHeld = (g: Pick<MachineState, "type" | "fluids">) =>
  burnerFuels(g).find((k) => (g.fluids?.[k] ?? 0) > 0.01);

/** True if a combined cycle lacks the water it turns to steam (the others need none). */
export const burnerDry = (g: Pick<MachineState, "type" | "fluids">) =>
  MACHINES[g.type].rate > 0 && (g.fluids?.water ?? 0) < MIN_WATER;

/**
 * Keep a generator fed by pipe burning while it is needed: it draws a sip of the fuel in its tank and burns it down
 * like any other generator, so what it burns follows what its network asks of it. True if it can run: something
 * burning or fuel waiting, and water in a combined cycle (without it, it stops with its fuel untouched).
 */
export function ignite(g: MachineState, needed: boolean, dirty: (id: number) => void): boolean {
  if (burnerDry(g)) return false;
  const kind = fuelHeld(g);
  const def = MACHINES[g.type];
  const sip = (def.outputKW / 1000 / def.fuelEfficiency) * SIP_SECONDS; // MJ
  // Top up before the last of it burns out: a generator that ran dry mid-tick would give power for nothing.
  if (g.burn < sip / 4 && needed && kind && g.fluids) {
    const litres = Math.min(g.fluids[kind] ?? 0, sip / FLUIDS[kind].mj);
    g.fluids[kind] = (g.fluids[kind] ?? 0) - litres;
    g.burn += litres * FLUIDS[kind].mj;
    g.fluid = kind;
    dirty(g.id);
  }
  return g.burn > 0 || !!kind;
}

/** Take the water a generator boiled from where it keeps it; true if what players see changed. */
export function boil(g: MachineState, litres: number): boolean {
  if (!isBurner(g.type)) {
    const was = Math.floor(g.water);
    g.water = Math.max(0, g.water - litres);
    return Math.floor(g.water) !== was;
  }
  if (!g.fluids || litres <= 0) return false;
  const was = Math.floor(g.fluids.water ?? 0);
  g.fluids.water = Math.max(0, (g.fluids.water ?? 0) - litres);
  return Math.floor(g.fluids.water) !== was;
}
