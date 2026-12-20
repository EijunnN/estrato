import { ITEMS } from "../data/items";
import { MACHINES } from "../data/machines";
import { FLUIDS } from "../fluids/kinds";
import { t } from "../i18n/t";
import type { MachineState } from "../net/protocol";
import { stall } from "./process";
import { isBigTank, isBurner, isPlant, isWell } from "./types";

const MIN_WATER = 0.05;
const low = (name: string) => name.toLowerCase();

/** Why a generator fed by pipe gives nothing: no water for its steam, or no fuel in its tank (undefined: it has both). */
export function burnerShortage(m: MachineState): string | undefined {
  const def = MACHINES[m.type];
  if (def.rate > 0 && (m.fluids?.water ?? 0) < MIN_WATER) return t("status.noWater");
  const fuels = def.fluidPorts?.[0]?.accepts ?? [];
  return m.burn <= 0 && !fuels.some((k) => (m.fluids?.[k] ?? 0) > 0.01) ? t("petro.noFuelPipe") : undefined;
}

/** A tank's alarm, if its level is outside the band its players set. */
export function tankAlarm(m: MachineState): string | undefined {
  if (!m.alarm || !isBigTank(m.type)) return undefined;
  const share = m.water / MACHINES[m.type].tank;
  return share < m.alarm[0] ? t("petro.alarmLow") : share > m.alarm[1] ? t("petro.alarmHigh") : undefined;
}

/**
 * What a machine of G11 that stands still tells its players, most useful first: which outlet is full ("Producción
 * detenida · Salida de fuelóleo pesado llena"), what it lacks, that its pipe has no pressure, a tank's alarm.
 * Undefined: nothing of its own to say (no power, paused: the usual reasons follow).
 */
export function petroStatus(m: MachineState): string | undefined {
  if (isPlant(m.type)) {
    const s = stall(m);
    if (s?.why === "recipe") return t("petro.noRecipe");
    if (s?.why === "outlet") return t("petro.outletFull", { fluid: low(FLUIDS[s.fluid].name) });
    if (s?.why === "output") return t("petro.outputFull", { item: low(ITEMS[s.item].name) });
    if (s && m.dry) return t("petro.noPressure");
    if (s?.why === "fluid") return t("petro.lacksFluid", { fluid: low(FLUIDS[s.fluid].name) });
    if (s?.why === "item") return t("petro.lacksItem", { item: ITEMS[s.item].short });
    return undefined;
  }
  if (m.dry) return t("petro.noPressure");
  if (isWell(m.type) && m.water >= MACHINES[m.type].capacity) return t("status.outputFull");
  if (isBurner(m.type)) return undefined; // shortage() speaks for generators
  return tankAlarm(m);
}
