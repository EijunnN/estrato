import { ITEMS } from "../data/items";
import { MACHINES } from "../data/machines";
import type { MachineState } from "../net/protocol";
import { fuelsFor, wasteFull } from "../refining/machines";
import { botsOf } from "../robots/robots";
import { isConsumer, isGenerator } from "../rules/network";
import { cycleOf, extraFull, fluidShort, MAKERS, missing, outputFull } from "../rules/production";
export const MIN_WATER = 0.05;
export function shortage(m: MachineState) {
  if (!isGenerator(m) || m.standby || m.working || m.adrift) return;
  if (wasteFull(m) && m.burn <= 0) return "Residuos llenos";
  const water = MACHINES[m.type].tank > 0 && m.water < MIN_WATER;
  const fuel = m.burn <= 0 && !fuelsFor(m.type).some((i) => (m.fuel[i] ?? 0) > 0);
  return water ? (fuel ? "Sin agua ni combustible" : "Sin agua") : fuel ? "Sin combustible" : undefined;
}
export function diagnosis(m: MachineState) {
  if (m.adrift) return "Sin sustentación · revisa el anclaje";
  if (m.standby) return "En pausa";
  if (m.tripped) return "Parada térmica · reinicio a 60 °C";
  if ((m.temperature ?? 0) >= 85) return "Sobrecalentamiento · revisa la torre";
  if (m.type === "cooling_tower" && !m.cooling) return "Sin demanda térmica";
  if (m.working) return;
  if (isGenerator(m)) return shortage(m) ?? "Sin demanda";
  const def = MACHINES[m.type];
  if (MAKERS.has(m.type)) {
    const c = cycleOf(m);
    if (!c) return m.type === "smelter" ? "Entrada vacía · añade mineral" : "Sin receta";
    if (outputFull(m, c)) return "Salida llena";
    if (extraFull(m, c)) return "Salida secundaria llena";
    if (fluidShort(m, c)) return c.fluid?.[0] === "gas" ? "Sin gas" : "Sin agua";
    const need = missing(m, c);
    if (need) return `Falta ${ITEMS[need].short}`;
  }
  if (
    (m.type === "extractor" && m.stored >= def.capacity) ||
    (["pump", "gas_collector"].includes(m.type) && m.water >= def.capacity)
  )
    return "Salida llena";
  if (m.type === "train_station") {
    switch (m.trainStatus) {
      case "no_power":
        return "Sin energía";
      case "no_route":
        return "Sin ruta";
      case "dest_full":
        return "Destino lleno";
      case "idle":
        return "Tren en espera";
      case "inbound":
        return "Tren en camino";
      case "departing":
        return "Tren saliendo";
      case "empty":
        return "Sin tren";
    }
  }
  if (m.type === "drone_port") {
    switch (m.droneStatus) {
      case "no_power":
        return "Sin energía";
      case "no_target":
        return "Sin destino";
      case "full":
        return "Destino lleno";
      case "inbound":
        return "Dron en camino";
      case "away":
        return "Dron en vuelo";
      case "charging":
        return "Recargando";
    }
    if (m.droneMode === "receive") return "Esperando entrega";
    return m.hasDrone ? "Esperando carga" : "Sin dron";
  }
  if (m.type === "roboport" && !botsOf(m)) return "Sin mini-drones";
  if (m.type === "power_switch") return m.open ? "Abierto · sector aislado" : "Cerrado · pasa energía";
  if (m.type === "logic_sensor")
    return m.reading === undefined ? "Sin nada que leer" : m.signal ? "Señal activa" : "Señal inactiva";
  if (m.type === "sign_panel") return m.signal ? "Alarma activa" : undefined;
  if (m.type === "battery") return (m.charge ?? 0) >= def.capacity ? "Batería llena" : "Sin intercambio de energía";
  if (isConsumer(m) && !m.powered) return "Sin energía";
  if (m.type === "solar" && !m.flow) return "Sin luz solar";
}
