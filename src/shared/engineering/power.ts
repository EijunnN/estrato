import { machineRole } from "../codex/machineRoles";
import { ITEMS, type ItemId } from "../data/items";
import { MACHINE_FOR_ITEM, MACHINES, type MachineType } from "../data/machines";
import { RECIPES } from "../data/recipes";
import { type TechState, techDone } from "../data/tech";
import { FLUIDS } from "../fluids/kinds";
import { gradeOf, isPipeItem, limit } from "../hydraulics/lines";
import { t } from "../i18n/t";
import { fuelsFor } from "../refining/machines";

export const sources = Object.values(MACHINES)
  .filter((m) => m.outputKW > 0)
  .sort((a, b) => a.outputKW - b.outputKW);
export const sourceAt = (index?: number) => sources[index ?? -1] ?? MACHINES.generator;
export const planFor = (id: ItemId) => RECIPES.find((r) => r.output === id);
export const power = (kw: number) => (kw >= 1000 ? `${kw / 1000} MW` : `${kw} kW`);
export const pumps = ["pump", "pump2", "pump3", "pump4"] as const;
export type Pump = (typeof pumps)[number];
export const isPump = (id: ItemId): id is Pump => pumps.some((p) => p === id);
export function pumpStats(id: Pump) {
  const m = MACHINES[id];
  return {
    flow: m.rate * 60,
    draw: m.drawKW,
    count: Math.floor(m.rate / MACHINES.turbine.rate),
    pipe: (["pipe", "pipe2", "pipe3", "pipe4"] as const)[pumps.indexOf(id)]!,
  };
}
export function supply(type: MachineType) {
  if (type === "geothermal") return machineRole(type);
  if (type === "solar") return t("engineering.sun");
  if (type === "hydro") return t("engineering.tide");
  if (type === "beam_receiver") return t("engineering.beam");
  const m = MACHINES[type];
  const piped = m.fluidPorts?.[0]?.accepts?.map((k) => FLUIDS[k].name);
  const fuel = (piped ?? fuelsFor(type).map((i) => ITEMS[i].short)).join(" / ");
  return m.rate ? `${fuel} + ${m.rate * 60}${t("engineering.waterRate")}` : fuel;
}
export function badge(id: ItemId) {
  const type = MACHINE_FOR_ITEM[id];
  if (isPipeItem(id))
    return { text: `${t("engineering.carries")} · ${limit(gradeOf(id)) * 60} L/min`, tone: "cyan" } as const;
  if (!type) return;
  const m = MACHINES[type];
  if (m.outputKW)
    return {
      text: `${type === "beam_receiver" ? t("engineering.receives") : t("engineering.generates")} +${power(m.outputKW)}`,
      tone: "ok",
    } as const;
  if (isPump(id)) return { text: `${t("engineering.pumps")} · −${power(m.drawKW)}`, tone: "cyan" } as const;
  if (type === "battery" || type === "battery_bank") return { text: t("engineering.stores"), tone: "amber" } as const;
  if (type === "pole" || type === "power_tower") return { text: t("engineering.distributes"), tone: "amber" } as const;
  if (m.drawKW) return { text: t("engineering.draws") + power(m.drawKW), tone: "cyan" } as const;
  return { text: machineRole(type), tone: "cyan" } as const;
}
export function advice(tech: TechState, gap = 0) {
  if (!techDone(tech, "steam")) return t("engineering.addGenerator");
  if (gap > MACHINES.turbine.outputKW - MACHINES.pump.drawKW) return t("engineering.addThermal");
  return t("engineering.addSteam");
}
