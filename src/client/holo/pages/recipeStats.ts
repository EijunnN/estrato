import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES } from "../../../shared/data/machines";
import { portSummary } from "../../../shared/data/ports";
import { ASSEMBLING } from "../../../shared/data/production/assembling";
import { SMELTING } from "../../../shared/data/production/smelting";
import { isPlant } from "../../../shared/physics/energy";
import { fuelsFor } from "../../../shared/refining/machines";

/** The key figures shown under a blueprint's description: power, rates, storage, mouths. */
export function stats(id: ItemId): Array<[string, string]> {
  const type = MACHINE_FOR_ITEM[id];
  const fuel = ITEMS[id].fuelMJ;
  if (fuel) return [["Energía al quemar", `${fuel} MJ`]];
  if (!type) return [];
  const m = MACHINES[type];
  if (m.outputKW > 0)
    return [
      ["Potencia", m.outputKW >= 10000 ? `${m.outputKW / 1000} MW` : `${m.outputKW} kW`],
      ["Combustible", isPlant(type) ? ITEMS[fuelsFor(type)[0] ?? id].name : "Ramas, troncos, carbón"],
      m.tank > 0 ? ["Agua", `${m.rate * 60} L/min a plena carga`] : ["Depósito", `${m.capacity} u.`],
    ];
  if (type === "extractor" || type === "pump") {
    const pump = type === "pump";
    return [
      ["Consumo", `${m.drawKW} kW`],
      pump ? ["Bombeo (sobre agua)", `${m.rate * 60} L/min`] : ["Extracción", `${m.rate * 60} u/min`],
      pump ? ["Depósito", `${m.capacity} L`] : ["Almacén interno", `${m.capacity} u.`],
    ];
  }
  if (type === "smelter" || type === "assembler") {
    const r = SMELTING[0];
    const smelts = r ? `${Math.round((60 / r.seconds) * r.outCount)} lingotes/min` : "—";
    return [
      ["Consumo", `${m.drawKW} kW`],
      type === "smelter" ? ["Fundición", smelts] : ["Recetas", ASSEMBLING.map((a) => ITEMS[a.output].short).join(", ")],
      type === "smelter"
        ? ["Entrada / salida", `${m.capacity} + ${m.capacity} u.`]
        : ["Por ingrediente", `${m.capacity} u.`],
    ];
  }
  if (m.maxLinks === 0)
    return [
      type === "storage" ? ["Capacidad", `${m.capacity} u. en total`] : ["Bocas", portSummary(type)],
      ["Energía", "No necesita"],
    ];
  return [
    ["Cables", `hasta ${m.maxLinks}`],
    ["Altura", `${m.height} m`],
  ];
}
