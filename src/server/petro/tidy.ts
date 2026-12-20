import { MACHINES } from "../../shared/data/machines";
import { type FluidKind, isFluid } from "../../shared/fluids/kinds";
import { isValveStep } from "../../shared/fluids/state";
import type { MachineState } from "../../shared/net/protocol";
import { PROCESS_BY_ID } from "../../shared/petro/process";
import { isBigTank, isBurner, isPetro, isPlant, isWell } from "../../shared/petro/types";
import { isTrainMode } from "../../shared/trains/trainState";

const litres = (v: unknown, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0;

/**
 * A machine as loaded, with only the G11 fields its kind keeps and nothing a damaged or edited save could slip in
 * (v25): litres by known fluid within its tanks, a valve's limit among its steps, a tank's lock and alarm band, a
 * well's richness, a plant's recipe among its own. Machines of other kinds keep none of them.
 */
export function tidyPetro(m: MachineState) {
  const def = MACHINES[m.type];
  if (isPlant(m.type) || isBurner(m.type)) {
    const held: Partial<Record<FluidKind, number>> = {};
    for (const [kind, n] of Object.entries(m.fluids ?? {}))
      if (isFluid(kind) && litres(n, 1e6)) held[kind] = litres(n, Math.max(def.tank * 4, 400));
    m.fluids = held;
  } else delete m.fluids;
  if (isPlant(m.type) && m.recipe !== null && PROCESS_BY_ID.get(m.recipe)?.machine !== m.type) m.recipe = null;
  if (m.type !== "flow_valve" || !isValveStep(m.limit)) delete m.limit;
  if (!isBigTank(m.type) || !isFluid(m.lock)) delete m.lock;
  const [low, high] = Array.isArray(m.alarm) ? m.alarm : [];
  const band = typeof low === "number" && typeof high === "number" && low >= 0 && high <= 1 && low <= high;
  if (isBigTank(m.type) && band) m.alarm = [low, high];
  else delete m.alarm;
  if (isWell(m.type)) m.rich = m.rich === 0.75 || m.rich === 1.5 ? m.rich : 1;
  else delete m.rich;
  if (isBigTank(m.type) || m.type === "fluid_dock") {
    m.fluid = isFluid(m.fluid) ? m.fluid : null;
    m.water = litres(m.water, def.tank);
  }
  if (m.type === "fluid_dock") m.trainMode = isTrainMode(m.trainMode) ? m.trainMode : "load";
  if (isWell(m.type)) m.fluid = "crude";
  delete m.dry; // worked out again on the first tick
  return isPetro(m.type);
}
