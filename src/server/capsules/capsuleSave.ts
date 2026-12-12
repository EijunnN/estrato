import { isAlt } from "../../shared/capsules/alts";
import type { CapsuleState } from "../../shared/capsules/capsule";
import { CAPSULES, type CapsuleSite } from "../../shared/capsules/sites";
import { isItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { Inventory, MachineState } from "../../shared/net/protocol";

/** The machine a capsule's socket plugs into: the nearest one that takes cables within CAPSULES.LINK (its id). */
export function socketFor(machines: Iterable<MachineState>, site: CapsuleSite): number | undefined {
  let best: number | undefined;
  let near: number = CAPSULES.LINK;
  for (const m of machines) {
    const d = Math.hypot(m.x - site.x, m.z - site.z) - MACHINES[m.type].radius;
    if (MACHINES[m.type].maxLinks > 0 && d <= near) [best, near] = [m.id, d];
  }
  return best;
}

/** A capsule's saved state made sound: only what its site asks for, within its limits, picks the colony really has. */
export function cleanCapsule(site: CapsuleSite, raw: Partial<CapsuleState>, alts: ReadonlySet<string>): CapsuleState {
  const given: Inventory = {};
  for (const [item, n] of Object.entries(raw.given ?? {})) {
    const need = isItemId(item) ? (site.parts[item] ?? 0) : 0;
    if (isItemId(item) && need > 0 && Number(n) > 0) given[item] = Math.min(need, Math.floor(Number(n)));
  }
  const pick = raw.pick === "core" || (isAlt(raw.pick) && alts.has(raw.pick)) ? raw.pick : null;
  return {
    id: site.id,
    given,
    charge: Math.max(0, Math.min(site.seconds, Number(raw.charge) || 0)),
    open: raw.open === true,
    offer: (Array.isArray(raw.offer) ? raw.offer : []).filter(isAlt),
    pick,
  };
}
