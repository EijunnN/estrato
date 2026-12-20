import { ALL_PHASES } from "../campaign/phases";
import { ITEMS, type ItemId } from "../data/items";
import { MACHINES, machineFor } from "../data/machines";
import { RECIPES } from "../data/recipes";
import { isStructureType, STRUCTURES } from "../data/structures";
import { TECH_BY_ID, type TechId } from "../data/tech";
import { HORIZON_ITEMS } from "../horizon/catalog";
import { onLocale } from "../i18n/locale";
import { t } from "../i18n/t";
import { goods } from "../orbit/catalog";
import { OVERCLOCKABLE } from "../overclock/overclock";
import { fuelsFor } from "../refining/machines";
import { machineRole } from "./machineRoles";
import { production, type Source, sourcesOf } from "./sources";

export interface Use {
  kind: "craft" | "product" | "tech" | "phase" | "role";
  label: string;
  detail: string;
  item?: ItemId;
  recipe?: string;
  techId?: TechId;
  phase?: number;
}
export type Link = { text: string; item?: ItemId };
const link = (item: ItemId, text = ITEMS[item].short): Link => ({ text, item });
function route(item: ItemId, source: Source): Link[][] {
  const inputs = source.ingredients.map((i) => link(i.item));
  const steps: Link[][] = [];
  if (source.fluid) {
    const f = source.fluid;
    steps.push([{ text: f.origin }]);
    inputs.unshift(link(f.machineItem, t("codex.routePiped", { machine: ITEMS[f.machineItem].name, fluid: f.name })));
  } else if (source.kind === "world") {
    return [[{ text: source.title }], [link(item, ITEMS[item].name)]];
  } else if (source.machineItem === "assembler" && inputs.every((i) => i.item?.endsWith("_ingot"))) {
    const ores = inputs.flatMap(
      (i) =>
        production
          .find((p) => p.output === i.item && p.source.machineItem === "smelter")
          ?.source.ingredients.map((v) => link(v.item)) ?? [],
    );
    steps.push(ores, [link("smelter")]);
  }
  if (inputs.length) steps.push(inputs);
  steps.push(
    [source.machineItem ? link(source.machineItem, source.title) : { text: source.title }],
    [link(item, ITEMS[item].name)],
  );
  return steps;
}
const EQUIP = { face: "codex.equipFace", hands: "codex.equipHands", back: "codex.equipBack" } as const;
function usesOf(id: ItemId) {
  const uses: Use[] = [];
  const def = ITEMS[id];
  const type = machineFor(id);
  const role = (label: string, detail: string, item?: ItemId) => uses.push({ kind: "role", label, detail, item });
  if (Object.hasOwn(goods, id)) role(t("codex.roleOrbit"), t("codex.tagOrbit"));
  if (Object.hasOwn(HORIZON_ITEMS, id)) role(t("codex.roleHorizon"), t("codex.tagHorizon"));
  if (id === "pipe2" || id === "pipe3" || id === "pipe4") role(def.name, t("codex.tagBuild"), id);
  if (type) role(machineRole(type), t("codex.tagFunction"), id);
  if (isStructureType(id)) role(STRUCTURES[id].name, t("codex.tagBuild"), id);
  if (def.slot) role(t(EQUIP[def.slot]), t("codex.tagGear"));
  if (def.fuelMJ)
    for (const m of ["generator", "turbine", "thermal", "reactor", "fusion", "annihilator"] as const)
      if (fuelsFor(m).includes(id)) role(MACHINES[m].name, t("codex.tagFuel", { mj: def.fuelMJ }), m);
  if (id === "overclock_core")
    for (const m of OVERCLOCKABLE) role(MACHINES[m].name, t("codex.roleOverclock"), MACHINES[m].item);
  if (id === "drone") role(t("codex.roleDrone"), t("codex.tagTransport"), "drone_port");
  if (id === "constructor_bot") role(t("codex.roleBot"), t("codex.tagRobotics"), "roboport");
  if (id === "boxcar" || id === "hauler") role(ITEMS[id].description, t("codex.tagTransport"), "train_station");
  if (id === "train") role(t("codex.roleTrain"), t("codex.tagTransport"), "train_station");
  if (id === "tank_wagon") role(t("petro.roleTanker"), t("codex.tagTransport"), "fluid_dock");
  for (const m of Object.values(MACHINES)) if (m.item === id && m.type !== type) role(machineRole(m.type), m.name);
  if (id === "coolant") role(t("codex.roleCoolant"), t("codex.tagTower"), "cooling_tower");
  if (id === "rover") role(t("codex.roleRover"), t("codex.tagTransport"));
  if (id !== "fusion_cell" && id !== "antimatter" && (ITEMS[id].fuelMJ || id === "power_cell"))
    role(t("codex.roleRefuel"), t("codex.tagTransport"), "rover");
  if (id === "hover") role(t("codex.roleHover"), t("codex.tagTransport"), "hover_pad");
  if (id === "belt2" || id === "belt3" || id === "belt4" || id === "belt5" || id === "grav_conduit")
    role(t("codex.roleUpgrade"), t("codex.tagLaying"));
  if (id === "cable") role(t("codex.roleCable"), t("codex.tagPower"), "generator");
  for (const { output, source } of production) {
    const input = source.ingredients.find((i) => i.item === id);
    if (input || source.machineItem === id || source.fluid?.machineItem === id)
      uses.push({
        kind: "product",
        label: ITEMS[output].name,
        item: output,
        detail: input ? t("codex.useInput", { count: input.count, title: source.title }) : source.title,
      });
  }
  for (const r of RECIPES)
    if (r.inputs[id])
      uses.push({
        kind: "craft",
        label: ITEMS[r.output].name,
        item: r.output,
        recipe: r.id,
        detail: t("codex.useCraft", { count: r.inputs[id] }),
      });
  for (const tech of Object.values(TECH_BY_ID))
    if (tech.cost[id])
      uses.push({
        kind: "tech",
        label: tech.name,
        detail: t("codex.useTech", { count: tech.cost[id] }),
        techId: tech.id,
      });
  for (const p of ALL_PHASES)
    if (p.cargo[id])
      uses.push({
        kind: "phase",
        label: p.name,
        phase: p.n,
        detail: t("codex.usePhase", { count: p.cargo[id], phase: p.n }),
      });
  return uses;
}
function build(item: ItemId) {
  const sources = sourcesOf(item);
  const steps = sources[0] ? route(item, sources[0]) : [];
  const chain = steps.map((group) => group.map((l) => l.text).join(" + ")).join(" → ");
  const type = machineFor(item);
  const summary = type ? machineRole(type) : ITEMS[item].description;
  return { item, summary, sources, steps, chain, uses: usesOf(item) };
}
const records = new Map<ItemId, ReturnType<typeof build>>();
onLocale(() => records.clear());
export function codexOf(item: ItemId) {
  let record = records.get(item);
  if (!record) {
    record = build(item);
    records.set(item, record);
  }
  return record;
}
