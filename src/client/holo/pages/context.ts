import type { CampaignState } from "../../../shared/campaign/phases";
import { ITEMS, type ItemDef, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { productsOf } from "../../../shared/data/production/itemSource";
import { type Cost, QUEUE_MAX, RECIPES, type Recipe, type RecipeCategory } from "../../../shared/data/recipes";
import { recipeUnlocked, TECH_BY_ID, type TechId, type TechState, techUnlocks } from "../../../shared/data/tech";
import { sourceAt } from "../../../shared/engineering/power";
import { t } from "../../../shared/i18n/t";
import type {
  BeltState,
  CableState,
  GearState,
  HealthState,
  Inventory,
  MachineState,
  PipeState,
  QueueState,
} from "../../../shared/net/protocol";
import type { NetworkStats } from "../../../shared/rules/network";
import type { HoloUI } from "../HoloUI";
import type { MapSource } from "../map/MapSource";
import type { HoloAction } from "../pageTypes";
import type { ScrollList } from "./scroll/scrollList";

export type { HoloAction, HoloPointer, Page, PointerResult } from "../pageTypes";

export type PageId = "craft" | "inventory" | "gear" | "map" | "tech" | "guide" | "blueprints" | "machine" | "network";

/** What the player has selected in the wrist menu (survives closing it). */
export interface Selection {
  allPlans?: boolean;
  gridPage?: number;
  wirePage?: number;
  atlas?: number;
  fleet?: number;
  petroBelts?: number;
  page: PageId;
  category: RecipeCategory;
  recipe: string;
  item: ItemId;
  search: string;
  searching: boolean;
  warehouse?: { id: number; port?: number; page: number; stored: ScrollList; bag: ScrollList };
  cargoPages?: number[];
  compareFuel?: boolean;
  /** Machine whose page is open (E on a machine). */
  machine: number | null;
  /** Technology picked in the tree. */
  tech: TechId;
  /** Guide open on the GUÍA page (index in GUIDES). */
  guide: number;
  need?: number;
  source?: number;
}

/** Everything a page needs to draw itself. */
export interface HoloContext {
  blueprints: import("../../blueprints/Blueprints").Blueprints;
  ui: HoloUI;
  sel: Selection;
  inventory: Inventory;
  queue: QueueState;
  gear: GearState;
  health: HealthState;
  time: number;
  day: number; // the room's solar clock, 0..1 (dayCycle.ts)
  player: { name: string; hue: number; room: string; players: number; x: number; z: number; yaw: number };
  machines: () => Iterable<MachineState>;
  machineById: (id: number) => MachineState | undefined;
  cablesOf: (id: number) => CableState[];
  beltsOf: (id: number) => BeltState[];
  pipesOf: (id: number) => PipeState[];
  networkOf: (id: number) => { members: MachineState[]; stats: NetworkStats };
  /** The tactical map's state and live feeds. */
  map: MapSource;
  /** The room's research and co-op campaign. */
  tech: TechState;
  project?: number;
  classic?: boolean;
  campaign: CampaignState;
}

/** Short tag of an item's kind (grid corners) and its long name (cards). */
export const kindTag = (d: ItemDef, long = false): string =>
  ({
    machine: long ? t("holo.kindMachineLong") : t("holo.kindMachine"),
    part: t("holo.kindPart"),
    gear: t("holo.kindGear"),
    structure: long ? t("holo.kindStructureLong") : t("holo.kindStructure"),
    resource: long ? t("holo.kindResourceLong") : t("holo.kindResource"),
  })[d.kind];

/** Items the player carries (count > 0), in registry order. */
export const heldItems = (inv: Inventory): ItemId[] =>
  (Object.keys(ITEMS) as ItemId[]).filter((id) => (inv[id] ?? 0) > 0);

/** The inventory page's item: the selection while the player has some, else the first item held (null: nothing). */
export function inventoryItem(sel: Selection, inv: Inventory): ItemId | null {
  if ((inv[sel.item] ?? 0) <= 0) sel.item = heldItems(inv)[0] ?? sel.item;
  return (inv[sel.item] ?? 0) > 0 ? sel.item : null;
}

/** Item previewed as a hologram on the current page (null: none, e.g. an empty inventory). */
export function previewItem(sel: Selection, c: Pick<HoloContext, "machineById" | "inventory">): ItemId | null {
  if (sel.page === "guide" && sel.need === 0) return sourceAt(sel.source).item;
  if (sel.page === "blueprints" || sel.page === "gear" || sel.page === "map" || sel.page === "guide") return null;
  if (sel.page === "network") return null;
  if (sel.page === "machine" && (sel.machine ?? 0) < 0) return null;
  if (sel.page === "tech") return techUnlocks(sel.tech)[0]?.output ?? null;
  if (sel.page === "inventory") return inventoryItem(sel, c.inventory);
  const m = sel.page === "machine" && sel.machine !== null ? c.machineById(sel.machine) : undefined;
  if (m) return MACHINES[m.type].item;
  return recipeById(sel.recipe)?.output ?? sel.item;
}

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}

/** Text as the search compares it: no accents, lower case ("Polímero" and "polimero" match). */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** How a blueprint matches a search: rank 0 by its name, 1 by a product its machine makes (`product`), 2 by its text. */
export interface SearchMatch {
  rank: number;
  product?: string;
}

/** Whether recipe `r` matches the search `raw` (null: it doesn't). */
export function searchMatch(r: Recipe, raw: string): SearchMatch | null {
  const q = fold(raw.trim());
  if (!q) return null;
  const def = ITEMS[r.output];
  if (fold(def.name).includes(q)) return { rank: 0 };
  const product = productsOf(r.output)
    .map((id) => ITEMS[id].name)
    .find((name) => fold(name).includes(q));
  if (product) return { rank: 1, product };
  return fold(def.description).includes(q) ? { rank: 2 } : null;
}

/** Recipes shown in the list: the search across every category (best matches first), or the selected category. */
export function visibleRecipes(sel: Selection): Recipe[] {
  if (!sel.search.trim()) return RECIPES.filter((r) => r.category === sel.category);
  return RECIPES.map((r) => [r, searchMatch(r, sel.search)] as const)
    .filter((e): e is readonly [Recipe, SearchMatch] => e[1] !== null)
    .sort((a, b) => a[1].rank - b[1].rank)
    .map(([r]) => r);
}

/** How many times `cost` can be paid from `inv`, also limited by free queue slots. */
export function affordable(cost: Cost, inv: Inventory, queue: QueueState): number {
  let n = QUEUE_MAX - queue.jobs.length;
  for (const [id, need] of Object.entries(cost) as [ItemId, number][])
    n = Math.min(n, Math.floor((inv[id] ?? 0) / need));
  return Math.max(0, n);
}

/** Fold a "Fabricar" click for `count` units into a craft action, clamped to what can be paid (none if not researched). */
export function craftAction(
  recipe: Recipe,
  count: number,
  c: Pick<HoloContext, "tech" | "queue" | "inventory">,
): HoloAction {
  if (!recipeUnlocked(recipe, c.tech)) return null;
  const n = Math.min(count, affordable(recipe.inputs, c.inventory, c.queue));
  return n > 0 ? { t: "craft", recipe: recipe.id, count: n } : null;
}

/** Why "Fabricar" did nothing for the selected recipe. */
export function craftRefusal(c: HoloContext): string {
  const tech = recipeById(c.sel.recipe)?.tech;
  return tech && !recipeUnlocked({ tech }, c.tech)
    ? t("plant.techRequires", { name: TECH_BY_ID[tech].name })
    : t("holo.refuseMaterials");
}

/** Search typing in the wrist menu: "/" starts it, Enter/Escape ends it. Returns true if the key was used. */
export function typeSearch(s: Selection, e: KeyboardEvent): boolean {
  if (!s.searching) {
    if (e.key !== "/") return false;
    s.page = "craft";
    s.searching = true;
  } else if (e.key === "Enter" || e.key === "Escape") s.searching = false;
  else if (e.key === "Backspace") s.search = s.search.slice(0, -1);
  else if (e.key.length === 1 && s.search.length < 18) s.search += e.key;
  else return e.key !== "Tab";
  s.recipe = visibleRecipes(s)[0]?.id ?? s.recipe;
  return true;
}
