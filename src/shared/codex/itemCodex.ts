import { ALL_PHASES } from "../campaign/phases";
import { ITEMS, type ItemId } from "../data/items";
import { MACHINES, machineFor } from "../data/machines";
import { RECIPES } from "../data/recipes";
import { isStructureType, STRUCTURES } from "../data/structures";
import { TECH_BY_ID, type TechId } from "../data/tech";
import { HORIZON_ITEMS } from "../horizon/catalog";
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
    inputs.unshift(link(f.machineItem, `${ITEMS[f.machineItem].name} · ${f.name} por tubería`));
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
function usesOf(id: ItemId) {
  const uses: Use[] = [];
  const def = ITEMS[id];
  const type = machineFor(id);
  const role = (label: string, detail: string, item?: ItemId) => uses.push({ kind: "role", label, detail, item });
  if (Object.hasOwn(goods, id)) role("O · Industria y cargamento orbital", "ÓRBITA");
  if (Object.hasOwn(HORIZON_ITEMS, id)) role("J · Proyecto Horizonte de Sucesos", "HORIZONTE");
  if (type) role(machineRole(type), "FUNCIÓN", id);
  if (isStructureType(id)) role(STRUCTURES[id].name, "CONSTRUCCIÓN", id);
  if (def.slot) role(`Equipar en ${{ face: "rostro", hands: "manos", back: "espalda" }[def.slot]}`, "EQUIPO");
  if (def.fuelMJ)
    for (const m of ["generator", "turbine", "reactor", "fusion", "annihilator"] as const)
      if (fuelsFor(m).includes(id)) role(MACHINES[m].name, `${def.fuelMJ} MJ · COMBUSTIBLE`, m);
  if (id === "overclock_core")
    for (const m of OVERCLOCKABLE) role(MACHINES[m].name, "E · Instalar para acelerar", MACHINES[m].item);
  if (id === "drone") role("Instalar en un puerto de drones", "TRANSPORTE", "drone_port");
  if (id === "constructor_bot") role("Cargar en una torre robótica con E", "ROBÓTICA", "roboport");
  if (id === "train") role("Desplegar en una estación", "TRANSPORTE", "train_station");
  for (const m of Object.values(MACHINES)) if (m.item === id && m.type !== type) role(machineRole(m.type), m.name);
  if (id === "coolant") role("Refrigerar la red de agua", "TORRE", "cooling_tower");
  if (id === "rover") role("E conducir · F maletero y combustible · X desmontar", "TRANSPORTE");
  if (id !== "fusion_cell" && id !== "antimatter" && (ITEMS[id].fuelMJ || id === "power_cell"))
    role("Reposta el Rover con F", "TRANSPORTE", "rover");
  if (id === "hover") role("E pilotar · F maletero · se recarga en una estación", "TRANSPORTE", "hover_pad");
  if (id === "belt2" || id === "grav_conduit") role("Mejora una cinta existente con un clic", "TENDIDO");
  if (id === "cable") role("Une generadores y consumidores", "RED ELÉCTRICA", "generator");
  for (const { output, source } of production) {
    const input = source.ingredients.find((i) => i.item === id);
    if (input || source.machineItem === id || source.fluid?.machineItem === id)
      uses.push({
        kind: "product",
        label: ITEMS[output].name,
        item: output,
        detail: input ? `${input.count} × · ${source.title}` : source.title,
      });
  }
  for (const r of RECIPES)
    if (r.inputs[id])
      uses.push({
        kind: "craft",
        label: ITEMS[r.output].name,
        item: r.output,
        recipe: r.id,
        detail: `${r.inputs[id]} × · Fabricar`,
      });
  for (const t of Object.values(TECH_BY_ID))
    if (t.cost[id]) uses.push({ kind: "tech", label: t.name, detail: `${t.cost[id]} × · Nexo / TECH`, techId: t.id });
  for (const p of ALL_PHASES)
    if (p.cargo[id]) uses.push({ kind: "phase", label: p.name, phase: p.n, detail: `${p.cargo[id]} × · Fase ${p.n}` });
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
export function codexOf(item: ItemId) {
  let record = records.get(item);
  if (!record) {
    record = build(item);
    records.set(item, record);
  }
  return record;
}
