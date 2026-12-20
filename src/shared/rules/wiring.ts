import { MACHINES } from "../data/machines";
import { t } from "../i18n/t";
import type { CableState, Inventory, MachineState } from "../net/protocol";
import { isConsumer } from "./network";

/** Power cables: players run them by hand between machines and poles; whatever they join is one network. */
export const CABLE = {
  /** Meters covered by one cable item. */
  METERS_PER_ITEM: 4,
  /** Longest single span (m). */
  MAX_SPAN: 30,
  /** Longest span between two high-voltage towers (m). */
  TOWER_SPAN: 120,
  TRANSFORMER_SPAN: 240,
};

/** The longest cable that may join these two (two towers reach TOWER_SPAN, anything else MAX_SPAN). */
export const maxSpan = (a: Pick<MachineState, "type">, b: Pick<MachineState, "type">) =>
  a.type === "transformer" && b.type === "transformer"
    ? CABLE.TRANSFORMER_SPAN
    : (a.type === "transformer" && b.type === "substation") || (b.type === "transformer" && a.type === "substation")
      ? 60
      : [a, b].every((m) => m.type === "power_tower" || m.type === "transformer")
        ? CABLE.TOWER_SPAN
        : CABLE.MAX_SPAN;

type End = Pick<MachineState, "id" | "type" | "x" | "z"> & { y?: number };

export type WireCheck =
  | { ok: true; meters: number; cost: number }
  | { ok: false; meters: number; cost: number; reason: string };

type Point = Pick<End, "x" | "z" | "y"> & Partial<Pick<End, "type">>;
export const spanMeters = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z, a.type === "grid_socket" && b.type === "grid_socket" ? (a.y ?? 0) - (b.y ?? 0) : 0);
export const cableCost = (meters: number) => Math.max(1, Math.ceil(meters / CABLE.METERS_PER_ITEM));

/** Cables ending on machine `id`. */
export function linksOf(id: number, cables: Iterable<CableState>): number {
  let n = 0;
  for (const c of cables) if (c.a === id || c.b === id) n++;
  return n;
}

/** Can a cable run between `a` and `b` with what is in `inv`? Same rules on client and server. */
export function checkWire(a: End, b: End, cables: Iterable<CableState>, inv: Inventory): WireCheck {
  const meters = spanMeters(a, b);
  const cost = cableCost(meters);
  const fail = (reason: string): WireCheck => ({ ok: false, meters, cost, reason });
  const list = [...cables];
  if (a.id === b.id) return fail(t("rules.pickOtherMachine"));
  const unpowered = [a, b].find((m) => MACHINES[m.type].maxLinks === 0);
  if (unpowered) return fail(t("rules.noPower", { name: MACHINES[unpowered.type].name }));
  if (isConsumer(a) && isConsumer(b)) return fail(t("rules.wireNeedsSource"));
  if (list.some((c) => (c.a === a.id && c.b === b.id) || (c.a === b.id && c.b === a.id)))
    return fail(t("rules.alreadyLinked"));
  for (const m of [a, b]) {
    const max = MACHINES[m.type].maxLinks;
    if (linksOf(m.id, list) >= max) return fail(t("rules.maxCables", { name: MACHINES[m.type].name, max }));
  }
  const span = maxSpan(a, b);
  if (meters > span) return fail(t("rules.tooFarSpan", { m: meters.toFixed(0), max: span }));
  const have = inv.cable ?? 0;
  if (have < cost) return fail(t("rules.needCable", { need: cost, have }));
  return { ok: true, meters, cost };
}
