import type { ItemId } from "./items";
import { type Cost, RECIPES, type Recipe } from "./recipes";

/**
 * The room's technology tree: research shared by every player in a room. Each
 * technology costs materials, delivered at a research nexus (by hand or by
 * belt) while it is the room's active research, and unlocks recipes (see
 * `tech` in recipes.ts). Pure data and pure rules; the server owns the state.
 */

export type TechId =
  | "logistics"
  | "distribution"
  | "assembly"
  | "architecture"
  | "steam"
  | "hazmat"
  | "orbital_link"
  | "advanced_logistics"
  | "solar_power";

export interface TechDef {
  id: TechId;
  name: string;
  description: string;
  requires: TechId[];
  cost: Cost;
  /** Where its node sits in the wrist menu's tree: column (tier) and row. */
  col: number;
  row: number;
  /** A milestone unlocks no recipe: this says what it opens instead. */
  milestone?: string;
}

export const TECHS: TechDef[] = [
  {
    id: "logistics",
    name: "Logística básica",
    description: "Almacenes y cintas transportadoras: el mineral viaja solo de máquina en máquina.",
    requires: [],
    cost: { ferrite_ingot: 30 },
    col: 0,
    row: 1,
  },
  {
    id: "distribution",
    name: "Distribución industrial",
    description: "Divisores y unificadores para repartir una cinta entre varias máquinas o juntar varias en una.",
    requires: ["logistics"],
    cost: { ferrite_ingot: 40, belt: 16 },
    col: 1,
    row: 0,
  },
  {
    id: "assembly",
    name: "Ensamblaje y Electrónica",
    description: "El ensamblador eléctrico: une lingotes en vigas de acero y circuitos.",
    requires: ["logistics"],
    cost: { ferrite_ingot: 50, copper_ingot: 40 },
    col: 1,
    row: 2,
  },
  {
    id: "architecture",
    name: "Arquitectura industrial",
    description: "Cimientos, rampas y muros en rejilla de 8 m: suelos planos, varios pisos y naves cerradas.",
    requires: ["logistics"],
    cost: { ferrite_ingot: 40, logs: 10 },
    col: 1,
    row: 3,
  },
  {
    id: "steam",
    name: "Energía a Vapor",
    description: "Bombas de agua, tuberías y turbinas de vapor de 720 kW.",
    requires: ["assembly"],
    cost: { steel_beam: 20, circuit: 15, copper_ingot: 30 },
    col: 2,
    row: 1,
  },
  {
    id: "hazmat",
    name: "Supervivencia Tóxica",
    description: "Respiradores con filtro para trabajar en las zonas de aire tóxico.",
    requires: ["assembly"],
    cost: { circuit: 16, steel_beam: 12, coal: 40 },
    col: 2,
    row: 3,
  },
  {
    id: "orbital_link",
    name: "Enlace de Estrato",
    description: "Abre el enlace con la órbita y cierra la primera fase de la colonia.",
    requires: ["steam", "hazmat"],
    cost: { titanium_ingot: 50, circuit: 40, steel_beam: 40 },
    col: 3,
    row: 2,
    milestone: "Hito de fase: base de los futuros trenes y drones",
  },
  {
    id: "advanced_logistics",
    name: "Logística avanzada",
    description: "Cinta Mk2 de titanio al doble de velocidad, divisor inteligente con filtros y elevador de cinta.",
    requires: ["distribution", "hazmat"],
    cost: { titanium_ingot: 25, circuit: 20, steel_beam: 20 },
    col: 3,
    row: 0,
  },
  {
    id: "solar_power",
    name: "Energía Solar y Propulsión",
    description:
      "Celdas energéticas en el ensamblador, paneles solares, baterías industriales y el jetpack J-4. Energía limpia sin pasar por el vapor.",
    requires: ["assembly", "hazmat"],
    cost: { titanium_ingot: 30, circuit: 25, copper_ingot: 40 },
    col: 3,
    row: 1,
  },
];

export const TECH_BY_ID = Object.fromEntries(TECHS.map((t) => [t.id, t])) as Record<TechId, TechDef>;

/** Safe for untrusted strings and saved data. */
export const isTechId = (v: unknown): v is TechId => typeof v === "string" && Object.hasOwn(TECH_BY_ID, v);

/**
 * A room's research. `progress` keeps what was delivered to every technology
 * started, so switching the active research never loses anything. In a
 * sandbox room every technology counts as done.
 */
export interface TechState {
  sandbox: boolean;
  active: TechId | null;
  unlocked: TechId[];
  progress: Partial<Record<TechId, Cost>>;
}

export const freshTech = (sandbox = false): TechState => ({ sandbox, active: null, unlocked: [], progress: {} });

export const techDone = (s: TechState, id: TechId) => s.sandbox || s.unlocked.includes(id);

/** Can be researched now: not done, and everything it requires is. */
export const techAvailable = (s: TechState, id: TechId) =>
  !techDone(s, id) && TECH_BY_ID[id].requires.every((r) => techDone(s, r));

export const recipeUnlocked = (r: Pick<Recipe, "tech">, s: TechState) => !r.tech || techDone(s, r.tech);

/** The recipes a technology unlocks. */
export const techUnlocks = (id: TechId): Recipe[] => RECIPES.filter((r) => r.tech === id);

const entries = (c: Cost) => Object.entries(c) as [ItemId, number][];

/** Each material a technology costs: [item, needed, delivered so far]. */
export function techNeeds(s: TechState, id: TechId): Array<[ItemId, number, number]> {
  const got = s.progress[id] ?? {};
  return entries(TECH_BY_ID[id].cost).map(([item, need]) => [item, need, Math.min(need, got[item] ?? 0)]);
}

/** Share of a technology's materials delivered (0..1; 1 once done). */
export function techFraction(s: TechState, id: TechId): number {
  if (techDone(s, id)) return 1;
  const needs = techNeeds(s, id);
  const total = needs.reduce((n, [, need]) => n + need, 0);
  return total > 0 ? needs.reduce((n, [, , got]) => n + got, 0) / total : 0;
}

/** How many more of `item` the active research still takes (0: none, or no research running). */
export function stillNeeded(s: TechState, item: ItemId): number {
  if (!s.active) return 0;
  const need = TECH_BY_ID[s.active].cost[item] ?? 0;
  return Math.max(0, need - (s.progress[s.active]?.[item] ?? 0));
}

/** Every material of a technology delivered. */
export const techComplete = (s: TechState, id: TechId) => techNeeds(s, id).every(([, need, got]) => got >= need);

/** A saved or received research state, cleaned up: unknown technologies and bad amounts are dropped. */
export function sanitizeTech(raw: Partial<TechState> | undefined, sandbox = false): TechState {
  const s = freshTech(typeof raw?.sandbox === "boolean" ? raw.sandbox : sandbox);
  s.unlocked = [...new Set((raw?.unlocked ?? []).filter(isTechId))];
  s.active = isTechId(raw?.active) && techAvailable(s, raw.active) ? raw.active : null;
  for (const [id, got] of Object.entries(raw?.progress ?? {})) {
    if (!isTechId(id) || techDone(s, id) || !got) continue;
    const clean: Cost = {};
    for (const [item, need] of entries(TECH_BY_ID[id].cost)) {
      const n = Math.floor(Number(got[item]) || 0);
      if (n > 0) clean[item] = Math.min(n, need);
    }
    if (Object.keys(clean).length) s.progress[id] = clean;
  }
  return s;
}
