import { ITEMS } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import type { BeltItem, BeltState } from "../../shared/net/protocol";
import { routePath } from "../../shared/routing/route";
import { pointAt, type Vec3 } from "../../shared/rules/beltCurve";
import { portEnd } from "../../shared/rules/belts";
import type { BuildDeps } from "../machines/buildDeps";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { type BeltSim, view } from "./BeltSim";

/** A player picks items off a belt from this far away (m, to the item; the client offers it from 6 m). */
export const TAKE_REACH = 8;

/** Where each item of `b` rides in the world (null if one of its machines is gone). */
export function itemSpots(b: BeltState, machines: MachineSim, d: Pick<BuildDeps, "world">): Map<BeltItem, Vec3> | null {
  const from = machines.all.get(b.from);
  const to = machines.all.get(b.to);
  const A = from && portEnd(from, b.fromPort, d.world);
  const B = to && portEnd(to, b.toPort, d.world);
  const path = A && B ? routePath(A, B, d.world, b.style) : null;
  if (!path) return null;
  const spots = new Map<BeltItem, Vec3>();
  for (const it of b.items) {
    const pos = { x: 0, y: 0, z: 0 };
    pointAt(path, (it.d / Math.max(1e-6, b.length)) * path.length, pos, { x: 0, y: 0, z: 1 });
    spots.set(it, pos);
  }
  return spots;
}

/**
 * Pick one item off belt `id` by hand: `itemId` if it still rides there, else the one nearest the player; it must
 * be within TAKE_REACH and fit the inventory. It leaves the belt and lands in the inventory in one step (the server
 * runs one message at a time), so it is never both on the belt and carried, nor neither. Says why not, else null.
 */
export function takeFromBelt(
  sim: BeltSim,
  machines: MachineSim,
  d: BuildDeps,
  p: ServerPlayer,
  id: number,
  itemId?: number,
) {
  const b = sim.all.get(id);
  if (!b) return t("works.beltGone");
  const spots = itemSpots(b, machines, d);
  if (!spots || !b.items.length) return t("works.beltEmpty");
  const far = (it: BeltItem) => {
    const s = spots.get(it);
    return s ? Math.hypot(s.x - p.state.x, s.z - p.state.z) : Number.POSITIVE_INFINITY;
  };
  const asked = itemId === undefined ? undefined : b.items.find((it) => it.id === itemId);
  const it = asked ?? b.items.reduce((best, x) => (far(x) < far(best) ? x : best));
  if (far(it) > TAKE_REACH) return t("works.nearBelt");
  if (!d.fits(p, [[it.item, 1]])) return t("works.fullItem", { name: ITEMS[it.item].name });
  b.items.splice(b.items.indexOf(it), 1);
  d.give(p, it.item, 1);
  d.broadcast({ t: "belts", list: [view(b)] });
  return null;
}
