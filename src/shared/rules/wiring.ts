import { MACHINES } from "../data/machines";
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
};

/** The longest cable that may join these two (two towers reach TOWER_SPAN, anything else MAX_SPAN). */
export const maxSpan = (a: Pick<MachineState, "type">, b: Pick<MachineState, "type">) =>
  a.type === "power_tower" && b.type === "power_tower" ? CABLE.TOWER_SPAN : CABLE.MAX_SPAN;

type End = Pick<MachineState, "id" | "type" | "x" | "z">;

export type WireCheck =
  | { ok: true; meters: number; cost: number }
  | { ok: false; meters: number; cost: number; reason: string };

export const spanMeters = (a: Pick<End, "x" | "z">, b: Pick<End, "x" | "z">) => Math.hypot(a.x - b.x, a.z - b.z);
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
  if (a.id === b.id) return fail("Elige otra máquina");
  const unpowered = [a, b].find((m) => MACHINES[m.type].maxLinks === 0);
  if (unpowered) return fail(`${MACHINES[unpowered.type].name}: no usa energía`);
  if (isConsumer(a) && isConsumer(b)) return fail("Une la máquina a un poste o a un generador");
  if (list.some((c) => (c.a === a.id && c.b === b.id) || (c.a === b.id && c.b === a.id)))
    return fail("Ya están conectados");
  for (const m of [a, b]) {
    const max = MACHINES[m.type].maxLinks;
    if (linksOf(m.id, list) >= max)
      return fail(`${MACHINES[m.type].name}: ya tiene ${max} cable${max === 1 ? "" : "s"} (máx.)`);
  }
  const span = maxSpan(a, b);
  if (meters > span) return fail(`Demasiado lejos: ${meters.toFixed(0)} m (máx. ${span} m)`);
  if ((inv.cable ?? 0) < cost) return fail(`Necesitas ${cost} rollos de cable (tienes ${inv.cable ?? 0})`);
  return { ok: true, meters, cost };
}
