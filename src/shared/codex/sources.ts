import { ITEMS, type ItemId } from "../data/items";
import { MACHINES } from "../data/machines";
import { ASSEMBLING, type Ingredient } from "../data/production/assembling";
import type { Producer } from "../data/production/itemSource";
import { MANUFACTURING } from "../data/production/manufacturing";
import { REFINING, refineInputs } from "../data/production/refining";
import { SMELTING } from "../data/production/smelting";
import { RECIPES } from "../data/recipes";
import { RESOURCE_NODES } from "../data/resources";
import type { TechId } from "../data/tech";
import { FORGING, SYNTHESIS } from "../gravity/forge";
import { HORIZON_ITEMS } from "../horizon/catalog";
import { goods, minerals } from "../orbit/catalog";
import type { Science } from "../physics/catalog";
import { cycles } from "../physics/cycles";

export interface Source {
  kind: "world" | "craft" | "machine";
  title: string;
  ingredients: readonly Ingredient[];
  count: number;
  rate?: number;
  machineItem?: ItemId;
  recipe?: string;
  techId?: TechId;
  /** An alternative recipe (its name), unlocked by a capsule's black box. */
  alt?: string;
  /** It comes out as a by-product of something else. */
  byproduct?: boolean;
  fluid?: { name: string; litres: number; origin: string; machineItem: "pump" | "gas_collector" };
}
const kitTech = (id: ItemId) => RECIPES.find((r) => r.output === id)?.tech;
const industrial: { output: ItemId; source: Source }[] = [];
function add(
  machineItem: Producer,
  r: { output: ItemId; seconds: number; outCount: number; tech?: TechId; alt?: boolean; name?: string },
  ingredients: readonly Ingredient[],
  fluid?: Source["fluid"],
  byproduct = false,
) {
  industrial.push({
    output: r.output,
    source: {
      kind: "machine",
      title: MACHINES[machineItem].name,
      machineItem,
      ingredients,
      fluid,
      count: r.outCount,
      rate: (r.outCount * 60) / r.seconds,
      techId: r.tech ?? kitTech(machineItem),
      ...(r.alt ? { alt: r.name ?? "ALT" } : {}),
      ...(byproduct ? { byproduct } : {}),
    },
  });
}
for (const r of SMELTING) add("smelter", r, [{ item: r.input, count: r.inCount }]);
for (const r of ASSEMBLING) add("assembler", r, r.inputs);
for (const r of REFINING) {
  const solids = refineInputs(r).map(([item, count]) => ({ item, count }));
  const fluid: Source["fluid"] =
    r.fluid === "water"
      ? { name: "Agua", litres: r.litres, origin: "Lago", machineItem: "pump" }
      : { name: "Gas", litres: r.litres, origin: "Zona tóxica", machineItem: "gas_collector" };
  add("refinery", r, solids, fluid);
  if (r.extra) add("refinery", { ...r, output: r.extra[0], outCount: r.extra[1] }, solids, fluid, true);
}
for (const r of MANUFACTURING) add("manufacturer", r, r.inputs);
const labs = (Object.keys(cycles) as Science[])
  .filter((id) => id !== "cooling_tower")
  .map((id) => [id, cycles[id]] as const);
const forged = FORGING.map((f) => ["field_forge", f] as const);
for (const [id, c] of [...labs, ["graviton_synth", SYNTHESIS] as const, ...forged]) {
  const inputs = c.uses.map(([item, count]) => ({ item, count }));
  add(
    id,
    { output: c.makes[0], outCount: c.makes[1], seconds: c.seconds },
    inputs,
    c.fluid ? { name: "Gas", litres: c.fluid[1], origin: "Zona tóxica", machineItem: "gas_collector" } : undefined,
  );
  if (c.extra) add(id, { output: c.extra[0], outCount: c.extra[1], seconds: c.seconds }, [], undefined, true);
}
export const production = industrial;

const gather: Partial<Record<ItemId, string[]>> = {
  branches: ["Recoge ramas del suelo con E", "Tala árboles con el pico para obtener ramas y troncos"],
  logs: ["Tala árboles con el pico manteniendo el clic izquierdo"],
  overclock_core: ["Pulsa V y sigue la columna violeta. Recoge el núcleo con E"],
  nuclear_waste: ["Sale del reactor nuclear: 1 por cada barra quemada (boca de residuos, o recógelo con E)"],
};
export function sourcesOf(id: ItemId) {
  const list: Source[] = [];
  const world = (title: string) => list.push({ kind: "world", title, count: 1, ingredients: [] });
  if (Object.hasOwn(goods, id) || Object.hasOwn(HORIZON_ITEMS, id))
    world(
      Object.hasOwn(minerals, id) ? "Órbita · V escanear, E extraer o instala un extractor" : ITEMS[id].description,
    );
  for (const text of gather[id] ?? []) world(text);
  if (Object.values(RESOURCE_NODES).some((node) => node.item === id)) {
    const place =
      id === "uranium_ore"
        ? "Zona radiactiva · usa respirador"
        : id === "titanium_ore"
          ? "Zona tóxica · usa respirador"
          : "Yacimiento";
    world(`${place} · Busca ${ITEMS[id].short} con V y extrae con el pico`);
    list.push({
      kind: "machine",
      title: "Extractor eléctrico sobre el yacimiento",
      machineItem: "extractor",
      count: 1,
      ingredients: [],
      rate: MACHINES.extractor.rate * 60,
      techId: kitTech("extractor"),
    });
  }
  for (const r of RECIPES)
    if (r.output === id)
      list.push({
        kind: "craft",
        title: "Q → FABRICAR",
        recipe: r.id,
        techId: r.tech,
        count: r.count,
        rate: (r.count * 60) / r.seconds,
        ingredients: Object.entries(r.inputs).map(([item, count]) => ({ item: item as ItemId, count })),
      });
  for (const p of production) if (p.output === id) list.push(p.source);
  return list;
}
