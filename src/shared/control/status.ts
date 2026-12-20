import { drillsOre } from "../../shared/mills/cycles";
import { ITEMS } from "../data/items";
import { MACHINES } from "../data/machines";
import { t } from "../i18n/t";
import type { MachineState } from "../net/protocol";
import { burnerShortage, petroStatus } from "../petro/status";
import { isBurner, isPetro } from "../petro/types";
import { fuelsFor, wasteFull } from "../refining/machines";
import { botsOf } from "../robots/robots";
import { isConsumer, isGenerator } from "../rules/network";
import { cycleOf, extraFull, fluidShort, MAKERS, missing, outputFull } from "../rules/production";
export const MIN_WATER = 0.05;
export function shortage(m: MachineState) {
  if (!isGenerator(m) || m.standby || m.working || m.adrift) return;
  if (isBurner(m.type)) return burnerShortage(m);
  if (wasteFull(m) && m.burn <= 0) return t("status.wasteFull");
  const water = MACHINES[m.type].tank > 0 && m.water < MIN_WATER;
  const fuel = m.burn <= 0 && !fuelsFor(m.type).some((i) => (m.fuel[i] ?? 0) > 0);
  return water ? (fuel ? t("status.noWaterFuel") : t("status.noWater")) : fuel ? t("status.noFuel") : undefined;
}
export function diagnosis(m: MachineState) {
  if (m.shed) return t("industry.gridCut");
  if (m.adrift) return t("status.adrift");
  if (m.standby) return t("status.paused");
  if (m.tripped) return t("status.tripped");
  if ((m.temperature ?? 0) >= 85) return t("status.overheat");
  if (m.type === "cooling_tower" && !m.cooling) return t("status.noCooling");
  if (m.working) return;
  if (isGenerator(m)) return shortage(m) ?? t("status.noDemand");
  const petro = isPetro(m.type) ? petroStatus(m) : undefined;
  if (petro) return petro;
  const def = MACHINES[m.type];
  if (MAKERS.has(m.type)) {
    const c = cycleOf(m);
    if (!c) return m.type === "smelter" ? t("status.emptyInput") : t("status.noRecipe");
    if (outputFull(m, c)) return t("status.outputFull");
    if (extraFull(m, c)) return t("status.extraFull");
    if (fluidShort(m, c)) return c.fluid?.[0] === "gas" ? t("status.noGas") : t("status.noWater");
    const need = missing(m, c);
    if (need) return t("status.missing", { item: ITEMS[need].short });
  }
  if (
    (drillsOre(m.type) && m.stored >= def.capacity) ||
    (["pump", "pump2", "pump3", "pump4", "gas_collector"].includes(m.type) && m.water >= def.capacity)
  )
    return t("status.outputFull");
  if (m.type === "train_station") {
    switch (m.trainStatus) {
      case "no_power":
        return t("status.noPower");
      case "no_route":
        return t("status.noRoute");
      case "dest_full":
        return t("status.destFull");
      case "idle":
        return t("status.trainIdle");
      case "inbound":
        return t("status.trainInbound");
      case "departing":
        return t("status.trainDeparting");
      case "empty":
        return t("status.noTrain");
    }
  }
  if (m.type === "drone_port") {
    switch (m.droneStatus) {
      case "no_power":
        return t("status.noPower");
      case "no_target":
        return t("status.noTarget");
      case "full":
        return t("status.destFull");
      case "inbound":
        return t("status.droneInbound");
      case "away":
        return t("status.droneAway");
      case "charging":
        return t("status.charging");
    }
    if (m.droneMode === "receive") return t("status.awaitDelivery");
    return m.hasDrone ? t("status.awaitCargo") : t("status.noDrone");
  }
  if (m.type === "roboport" && !botsOf(m)) return t("status.noBots");
  if (m.type === "power_switch") return m.open ? t("status.switchOpen") : t("status.switchClosed");
  if (m.type === "logic_sensor")
    return m.reading === undefined
      ? t("status.nothingToRead")
      : m.signal
        ? t("status.signalOn")
        : t("status.signalOff");
  if (m.type === "sign_panel") return m.signal ? t("status.alarm") : undefined;
  if (m.type === "battery" || m.type === "battery_bank")
    return (m.charge ?? 0) >= def.capacity ? t("status.batteryFull") : t("status.noExchange");
  if (isConsumer(m) && !m.powered) return t("status.noPower");
  if (m.type === "hydro" || m.type === "geothermal") return t("status.noDemand");
  if (m.type === "solar" && !m.flow) return t("status.noSun");
}
