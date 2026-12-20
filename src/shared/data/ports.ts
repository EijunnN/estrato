import { t } from "../i18n/t";
import { isStore } from "../storage/types";
import { type ItemId, isItemId } from "./items";
import { type ItemPort, MACHINES, type MachineType } from "./machines";

/**
 * How a machine's belt mouths work and read: which way each one carries items now (a reversed lift swaps them),
 * "ENTRADA" / "SALIDA", numbered when the machine has several of a kind ("SALIDA 2"), the side each is on, and a
 * one-line summary ("1 entrada · 3 salidas"). Also the belt tiers and the smart splitter's output rules.
 */

/** 1: a plain belt (1.5 m/s); 2: a titanium Mk2 belt (3 m/s); 3: a gravitational conduit (6 m/s by a powered anchor). */
export type BeltTier = 1 | 2 | 3 | 4 | 5 | 6;
export const BELT_TIERS = [1, 2, 4, 5, 6, 3] as const;
export const BELT_ITEM = {
  1: "belt",
  2: "belt2",
  3: "grav_conduit",
  4: "belt3",
  5: "belt4",
  6: "belt5",
} as const satisfies Record<BeltTier, ItemId>;
/** The tier a save, a blueprint or a message names: anything unknown (or left out) is a plain belt. */
export const beltTier = (v: unknown): BeltTier => (v === 2 || v === 3 || v === 4 || v === 5 || v === 6 ? v : 1);
/** The tier an item lays (undefined: it is not a belt item). */
export const beltRank = (tier: BeltTier) => [0, 1, 2, 4, 3, 5, 6][tier]!;
export const tierOf = (item: unknown): BeltTier | undefined => BELT_TIERS.find((t) => BELT_ITEM[t] === item);

/** A smart splitter output takes any item, only one item, the overflow no other output takes, or nothing. */
export type FilterRule = "any" | "overflow" | "none" | ItemId;
export type Filters = [FilterRule, FilterRule, FilterRule];
export const DEFAULT_FILTERS: Readonly<Filters> = ["any", "any", "any"];
export const isFilterRule = (v: unknown): v is FilterRule =>
  v === "any" || v === "overflow" || v === "none" || isItemId(v);

/** What the port helpers need of a machine: its type and, for a lift, which way it runs and how many floors it climbs. */
export type PortOwner = { type: MachineType; reversed?: boolean; floors?: number };
const owner = (m: PortOwner | MachineType): PortOwner => (typeof m === "string" ? { type: m } : m);
const flipped = (m: PortOwner) => m.type === "lift" && !!m.reversed;

/** A lift climbs 1..MAX_FLOORS floors of FLOOR_M m: its top mouth at 0.9 + 4 × floors (4.9, 8.9, 12.9, 16.9 m). */
export const LIFT = { FLOOR_M: 4, MAX_FLOORS: 8 } as const;
export type LiftFloors = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** How many floors `m` climbs: 1 for anything but a lift, or a lift saved before v17. */
export function liftFloors(m: PortOwner): LiftFloors {
  const f = m.type === "lift" && typeof m.floors === "number" && Number.isFinite(m.floors) ? Math.round(m.floors) : 1;
  return Math.max(1, Math.min(LIFT.MAX_FLOORS, f)) as LiftFloors;
}

/** How tall `m` stands: a lift 4 m more for each floor above the first. */
export const heightOf = (m: PortOwner) => MACHINES[m.type].height + (liftFloors(m) - 1) * LIFT.FLOOR_M;

/** How many items `m` holds while passing them on: a lift two per floor. */
export const holdOf = (m: PortOwner) => MACHINES[m.type].capacity * liftFloors(m);

/** A machine's mouths as they work now: a reversed lift takes items in at the top and gives them out at the bottom. */
export function machinePorts(m: PortOwner | MachineType): ItemPort[] {
  const o = owner(m);
  const up = (liftFloors(o) - 1) * LIFT.FLOOR_M;
  const base = MACHINES[o.type].ports;
  const ports = up > 0 ? base.map((p) => (p.y > 2 ? { ...p, y: p.y + up } : p)) : base;
  return flipped(o) ? ports.map((p) => ({ ...p, kind: p.kind === "in" ? "out" : "in" })) : ports;
}

/** Whether port `port` of `m` takes items in or gives them out (undefined if it has no such port). */
export const portKindOf = (m: PortOwner | MachineType, port: number) => machinePorts(m)[port]?.kind;

/** "ENTRADA", "SALIDA", or "SALIDA 2" when there are several outputs (numbered in port order). */
export function portName(m: PortOwner | MachineType, index: number): string {
  const ports = machinePorts(m);
  const kind = ports[index]?.kind ?? "in";
  const same = ports.filter((p) => p.kind === kind);
  if (kind === "in") return t("status.portIn") + (same.length > 1 && isStore(owner(m).type) ? ` ${index + 1}` : "");
  return same.length > 1
    ? t("status.portOutN", { n: ports.slice(0, index).filter((p) => p.kind === kind).length + 1 })
    : t("status.portOut");
}

/**
 * The side a port is on, as the machine faces (its front is +Z, so +X is its
 * left); "derecha, delante" when another port shares that side; "arriba" / "abajo" on a lift.
 */
export function portSide(m: PortOwner | MachineType, index: number): string {
  const ports = machinePorts(m);
  const port = ports[index];
  if (!port) return "";
  if (owner(m).type === "lift") return port.y > 2 ? t("status.sideUp") : t("status.sideDown");
  const k = Math.round(port.yaw / (Math.PI / 2));
  const side = t(
    k === 0 ? "status.sideFront" : k === 1 ? "status.sideLeft" : k === -1 ? "status.sideRight" : "status.sideBack",
  );
  if (ports.filter((p) => p.yaw === port.yaw).length < 2) return side;
  return Math.abs(k) === 1 ? t(port.z > 0 ? "status.sideAhead" : "status.sideBehind", { side }) : side;
}

/** "1 entrada · 3 salidas". */
export function portSummary(m: PortOwner | MachineType): string {
  const n = (kind: "in" | "out") => machinePorts(m).filter((p) => p.kind === kind).length;
  const word = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
  return `${word(n("in"), "entrada")} · ${word(n("out"), "salida")}`;
}
