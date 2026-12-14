import { type ItemId, isItemId } from "../data/items";
import { EN_BLOCKS, EN_LEG, EN_YARD } from "../i18n/catalog/en/campaign/horizon/deep";
import { localize, localizeText } from "../i18n/localize";
import type { Inventory } from "../net/protocol";
import type { Reading } from "./sim";

/** The deep-space shipyard beside the station: three stages paid from the orbital stock, in order. */
const yard: { name: string; cost: Inventory }[] = [
  { name: "Quilla y espina de servicio", cost: { orbital_alloy: 30, heavy_frame: 20, steel_beam: 40 } },
  { name: "Brazos y grúas", cost: { orbital_alloy: 30, superconductor: 20, field_stabilizer: 6 } },
  { name: "Cuna y control", cost: { singular_sensor: 4, quantum_core: 6, void_matrix: 10 } },
];
localize("yard", Object.fromEntries(yard.entries()), { en: EN_YARD }, ["name"]);
export const YARD: readonly { name: string; cost: Inventory }[] = yard;
export const UMBRA_COST: Inventory = {
  ...{ warp_engine: 3, antigrav_core: 4, deep_nav: 1 },
  ...{ orbital_alloy: 24, gravity_lens: 6, dark_core: 2 },
};
/** A leg takes S seconds and burns FUEL antimatter capsules and COOLANT; outside a window, ASSIST more of each. */
export const TRIP = { S: 60, FUEL: 2, COOLANT: 2, ASSIST: 1, TANK: 12, HOLD: 400, SEATS: 4, TOW: 2 } as const;
export type Berth = "yard" | "deep";
export interface Umbra {
  at: Berth;
  /** Seconds left of the leg under way (0: berthed) out of `total`; `tow`: an assisted return, slow and free. */
  left: number;
  total: number;
  tow?: boolean;
  fuel: number;
  coolant: number;
  hold: Inventory;
}
export const freshUmbra = (): Umbra => ({ at: "yard", left: 0, total: 0, fuel: 0, coolant: 0, hold: {} });
/** Where the ship is along its leg, 0..1 from the yard to the deep base. */
export const legProgress = (u: Umbra, left = u.left) => {
  const k = u.total ? 1 - left / u.total : 1;
  return u.at === "yard" ? (u.left ? k : 0) : u.left ? 1 - k : 1;
};
const leg = ["Salida", "Aceleración", "Tránsito", "Frenado", "Aproximación"];
localizeText<number>("leg", leg, { en: EN_LEG });
export const LEG: readonly string[] = leg;
/** The stage of a leg by how much of it is done (0..1). */
export const legStage = (k: number) => (k < 0.12 ? 0 : k < 0.32 ? 1 : k < 0.68 ? 2 : k < 0.88 ? 3 : 4);
export const tripCost = (open: boolean) => ({
  fuel: TRIP.FUEL + (open ? 0 : TRIP.ASSIST),
  coolant: TRIP.COOLANT + (open ? 0 : TRIP.ASSIST),
});

/** The deep base: blocks on an 8 m grid around the core platform (the 3×3 at the origin). */
export const GRID = 8;
export const BLOCKS = {
  deck: { name: "Cubierta de anclaje", cost: { orbital_alloy: 2, steel_beam: 4 } },
  anchor: { name: "Ancla gravitatoria", cost: { antigrav_core: 1, field_stabilizer: 2, orbital_alloy: 4 } },
  beacon: { name: "Baliza de rumbo", cost: { orbital_alloy: 1, circuit: 2 } },
  depot: { name: "Depósito", cost: { orbital_alloy: 6, heavy_frame: 4 } },
  bay: { name: "Bahía de drones", cost: { drone: 2, orbital_alloy: 6, quantum_cpu: 2 } },
  forge: { name: "Calibrador de núcleos", cost: { gravity_lens: 2, superconductor: 6, orbital_alloy: 6 } },
} satisfies Record<string, { name: string; cost: Inventory }>;
localize("blocks", BLOCKS, { en: EN_BLOCKS }, ["name"]);
export type BlockKind = keyof typeof BLOCKS;
export const isBlockKind = (k: unknown): k is BlockKind => typeof k === "string" && Object.hasOwn(BLOCKS, k);
export interface Block {
  kind: BlockKind;
  x: number;
  z: number;
  /** Progress of the forge's cycle. */
  cycle?: number;
}
export const inCore = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) <= GRID * 1.5;
/** Is there floor under (x, z): the core or any block. */
export const onDeck = (x: number, z: number, base: Block[]) =>
  inCore(x, z) || base.some((b) => Math.abs(b.x - x) <= GRID / 2 && Math.abs(b.z - z) <= GRID / 2);
/** Units the base can hold: the core's lockers plus each depot. */
export const capacity = (base: Block[]) => 600 + 1500 * base.filter((b) => b.kind === "depot").length;
export const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
const count = (base: Block[], kind: BlockKind) => base.filter((b) => b.kind === kind).length;
/** How firmly the base holds its place, 0..1: each anchor (up to 3) adds 0.3 to what the singularity leaves. */
export const stability = (base: Block[], r: Reading) =>
  Math.min(1, 0.3 * Math.min(3, count(base, "anchor")) + 0.35 * r.stability);
/** Anchors hold everything within this many metres of them (and the core holds its own deck). */
export const HOLD_R = 70;
export const held = (x: number, y: number, z: number, base: Block[]) =>
  (inCore(x, z) && Math.abs(y) < 12) ||
  base.some((b) => b.kind === "anchor" && Math.hypot(b.x - x, y, b.z - z) < HOLD_R);
/** The forge's recipe: one collector core every FORGE_S seconds. */
export const FORGE_S = 30;
export const FORGE_BILL: Inventory = { gravity_lens: 2, dark_core: 1, field_data: 10 };

/** Three places worth measuring by hand, fixed by the room's seed, 90–150 m from the base. */
export function sites(seed: number) {
  return [0, 1, 2].map((i) => {
    const a = ((seed % 628) / 100 + i * 2.2) % 6.283;
    const r = 95 + ((seed >> (i * 3)) % 50);
    return {
      x: Math.round(Math.cos(a) * r),
      y: Math.round(Math.sin(a * 2 + i) * 30),
      z: Math.round(Math.sin(a) * r) - 30,
    };
  });
}
export const SITE = { R: 14, DATA: 12, REST: 180 } as const;

/** Automatic supply between the station and the base: one convoy in flight, the lanes served by priority. */
export const LANE = { QTY: 80, S: 45, MAX: 8 } as const;
export interface Lane {
  item: ItemId;
  /** Station → base. */
  out: boolean;
  priority: number;
}
export interface Convoy extends Lane {
  qty: number;
  left: number;
  /** Turned round: its destination had no room (or no depot) and it is taking the cargo home. */
  back?: boolean;
}
export function cleanInventory(raw: unknown, cap = 9999): Inventory {
  const out: Inventory = {};
  if (raw && typeof raw === "object")
    for (const [k, v] of Object.entries(raw))
      if (isItemId(k) && typeof v === "number" && Number.isFinite(v) && v > 0) out[k] = Math.min(cap, Math.floor(v));
  return out;
}
