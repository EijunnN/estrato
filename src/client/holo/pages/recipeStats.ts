import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES } from "../../../shared/data/machines";
import { portSummary } from "../../../shared/data/ports";
import { ASSEMBLING } from "../../../shared/data/production/assembling";
import { SMELTING } from "../../../shared/data/production/smelting";
import { t } from "../../../shared/i18n/t";
import { drillsOre } from "../../../shared/mills/cycles";

import { fuelsFor } from "../../../shared/refining/machines";
import { isStore } from "../../../shared/storage/types";

/** The key figures shown under a blueprint's description: power, rates, storage, mouths. */
export function stats(id: ItemId): Array<[string, string]> {
  const type = MACHINE_FOR_ITEM[id];
  const fuel = ITEMS[id].fuelMJ;
  if (fuel) return [[t("holoPagesMore.statBurn"), `${fuel} MJ`]];
  if (!type) return [];
  const m = MACHINES[type];
  if (type === "geothermal") return [[t("holoPagesMore.statPower"), "600–2400 kW"]];
  if (type === "hydro" || type === "solar")
    return [[t("holoPagesMore.statPower"), `${type === "hydro" ? 180 : 0}–${m.outputKW} kW`]];
  if (type === "beam_receiver") return [[t("holoPagesMore.statPower"), `${m.outputKW / 1000} MW`]];
  if (m.outputKW > 0)
    return [
      [t("holoPagesMore.statPower"), m.outputKW >= 10000 ? `${m.outputKW / 1000} MW` : `${m.outputKW} kW`],
      [
        t("holoPagesMore.statFuel"),
        fuelsFor(type)
          .map((i) => ITEMS[i].short)
          .join(" / "),
      ],
      m.tank > 0
        ? [t("holoPagesMore.statWater"), t("holoPagesMore.waterRate", { n: m.rate * 60 })]
        : [t("holoPagesMore.statTank"), `${m.capacity} u.`],
    ];
  if (drillsOre(type) || type.startsWith("pump")) {
    const pump = type.startsWith("pump");
    return [
      [t("holoPagesMore.statDraw"), `${m.drawKW} kW`],
      pump
        ? [t("holoPagesMore.statPump"), `${m.rate * 60} L/min`]
        : [t("holoPagesMore.statExtract"), `${m.rate * 60} u/min`],
      pump ? [t("holoPagesMore.statTank"), `${m.capacity} L`] : [t("holoPagesMore.statInternal"), `${m.capacity} u.`],
    ];
  }
  if (type === "smelter" || type === "assembler") {
    const r = SMELTING[0];
    const smelts = r ? t("holoPagesMore.ingotsMin", { n: Math.round((60 / r.seconds) * r.outCount) }) : "—";
    return [
      [t("holoPagesMore.statDraw"), `${m.drawKW} kW`],
      type === "smelter"
        ? [t("holoPagesMore.statSmelt"), smelts]
        : [t("holoPagesMore.statRecipes"), ASSEMBLING.map((a) => ITEMS[a.output].short).join(", ")],
      type === "smelter"
        ? [t("holoPagesMore.statInOut"), `${m.capacity} + ${m.capacity} u.`]
        : [t("holoPagesMore.statPerIngr"), `${m.capacity} u.`],
    ];
  }
  if (m.maxLinks === 0)
    return [
      isStore(type)
        ? [t("holoPagesMore.statCapacity"), t("holoPagesMore.capTotal", { n: m.capacity })]
        : [t("holoPagesMore.statPorts"), portSummary(type)],
      [t("holoPagesMore.statEnergy"), t("holoPagesMore.noneNeeded")],
    ];
  return [
    [t("holoPagesMore.statCables"), t("holoPagesMore.upTo", { n: m.maxLinks })],
    [t("holoPagesMore.statHeight"), `${m.height} m`],
  ];
}
