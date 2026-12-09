import { type GearSlot, ITEMS, type ItemDef, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { BeltTier, FilterRule } from "../../../shared/data/ports";
import { type Cost, QUEUE_MAX, RECIPES, type Recipe, type RecipeCategory } from "../../../shared/data/recipes";
import { recipeUnlocked, TECH_BY_ID, type TechId, type TechState, techUnlocks } from "../../../shared/data/tech";
import type {
  BeltState,
  CableState,
  GearState,
  HealthState,
  Inventory,
  MachineOp,
  MachineState,
  PipeState,
  QueueState,
} from "../../../shared/net/protocol";
import type { NetworkStats } from "../../../shared/rules/network";
import type { Action } from "../../core/Input";
import type { HoloUI } from "../HoloUI";
import type { MapSource } from "../map/MapSource";

export type PageId = "craft" | "inventory" | "gear" | "map" | "tech" | "machine";

/** What the player has selected in the wrist menu (survives closing it). */
export interface Selection {
  page: PageId;
  category: RecipeCategory;
  recipe: string;
  item: ItemId;
  search: string;
  searching: boolean;
  /** Machine whose page is open (E on a machine). */
  machine: number | null;
  /** Technology picked in the tree. */
  tech: TechId;
}

/** Everything a page needs to draw itself. */
export interface HoloContext {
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
  /** The room's research. */
  tech: TechState;
}

/** The menu's cursor and mouse this frame, for pages that drag, zoom or use keys (the map). */
export interface HoloPointer {
  x: number;
  y: number;
  /** Mouse movement this frame, in canvas pixels. */
  dx: number;
  dy: number;
  down: boolean;
  pressed: boolean;
  /** Wheel steps (+ = down / out). */
  wheel: number;
  hover: string | null;
  dt: number;
  key: (a: Action) => boolean;
}

/** `capture`: the page took the mouse movement (the cursor stays put). */
export interface PointerResult {
  redraw?: boolean;
  capture?: boolean;
  action?: HoloAction;
}

/** What a click asks the menu to do beyond changing the selection. */
export type HoloAction =
  | { t: "craft"; recipe: string; count: number }
  | { t: "cancel"; slot: number }
  | { t: "machine"; id: number; op: MachineOp; item?: ItemId; recipe?: string; port?: number; rule?: FilterRule }
  | { t: "place"; item: ItemId }
  /** Start running cable (from a machine, or pick both ends in the world). */
  | { t: "wire"; from: number | null }
  | { t: "unwire"; cable: number }
  /** Start laying belt (from a machine's output port, or pick the start in the world). */
  | { t: "lay"; from: number | null; port: number | null; tier?: BeltTier }
  | { t: "unbelt"; belt: number }
  /** Start laying water pipe (from a pump, turbine or support, or pick the start in the world). */
  | { t: "pipe"; from: number | null }
  | { t: "unpipe"; pipe: number }
  /** Wear a gear item from the inventory, or take off what a slot holds. */
  | { t: "equip"; item: ItemId }
  | { t: "unequip"; slot: GearSlot }
  /** Ping a spot for everyone (from the map). */
  | { t: "mark"; x: number; y: number; z: number }
  /** Make a technology the room's active research. */
  | { t: "research"; tech: TechId }
  | null;

export interface Page {
  draw(c: HoloContext): void;
  click(id: string, c: HoloContext): HoloAction;
  /** Every frame while open, before clicks. */
  pointer?(c: HoloContext, p: HoloPointer): PointerResult;
  /** The footer's hint, in place of the default one. */
  hint?: string;
}

/** Short tag of an item's kind (grid corners) and its long name (cards). */
export const kindTag = (d: ItemDef, long = false): string =>
  ({
    machine: long ? "KIT DE MÁQUINA" : "KIT",
    part: "PIEZA",
    gear: "EQUIPO",
    structure: long ? "ESTRUCTURA" : "OBRA",
    resource: long ? "MATERIAL" : "MAT",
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
  if (sel.page === "gear" || sel.page === "map") return null;
  if (sel.page === "tech") return techUnlocks(sel.tech)[0]?.output ?? null;
  if (sel.page === "inventory") return inventoryItem(sel, c.inventory);
  const m = sel.page === "machine" && sel.machine !== null ? c.machineById(sel.machine) : undefined;
  if (m) return MACHINES[m.type].item;
  return recipeById(sel.recipe)?.output ?? sel.item;
}

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Recipes shown in the list: the search across every category, or the selected category. */
export function visibleRecipes(sel: Selection): Recipe[] {
  const q = fold(sel.search.trim());
  if (q) return RECIPES.filter((r) => fold(ITEMS[r.output].name).includes(q));
  return RECIPES.filter((r) => r.category === sel.category);
}

/** How many times `cost` can be paid from `inv`, also limited by free queue slots. */
export function affordable(cost: Cost, inv: Inventory, queue: QueueState): number {
  let n = QUEUE_MAX - queue.jobs.length;
  for (const [id, need] of Object.entries(cost) as [ItemId, number][])
    n = Math.min(n, Math.floor((inv[id] ?? 0) / need));
  return Math.max(0, n);
}

/** Fold a "Fabricar" click for `count` units into a craft action, clamped to what can be paid (none if not researched). */
export function craftAction(recipe: Recipe, count: number, c: HoloContext): HoloAction {
  if (!recipeUnlocked(recipe, c.tech)) return null;
  const n = Math.min(count, affordable(recipe.inputs, c.inventory, c.queue));
  return n > 0 ? { t: "craft", recipe: recipe.id, count: n } : null;
}

/** Why "Fabricar" did nothing for the selected recipe. */
export function craftRefusal(c: HoloContext): string {
  const tech = recipeById(c.sel.recipe)?.tech;
  return tech && !recipeUnlocked({ tech }, c.tech)
    ? `Requiere investigar: ${TECH_BY_ID[tech].name}`
    : "Materiales insuficientes o cola llena";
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
