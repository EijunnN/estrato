import { isItemId } from "../../shared/data/items";
import { capacity, LANE, units } from "../../shared/horizon/deep";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { t } from "../../shared/i18n/t";
import type { State } from "../../shared/orbit/model";
import type { Ctx } from "./Horizon";

const depot = (h: HState) => h.base.some((b) => b.kind === "depot");
/** Room for `item` where a convoy heading to the base (or to the station) unloads. */
const room = (h: HState, o: State, toBase: boolean, item: keyof State["stock"]) =>
  toBase ? (depot(h) ? capacity(h.base) - units(h.store) : 0) : 9999 - (o.stock[item] ?? 0);

/** A lane on, raised to priority 2, or off: the same order pressed again (as the orbital routes). */
export function laneCommand(c: Ctx, m: HorizonCommand): string | undefined {
  const { h, a, free } = c;
  if (a.zone !== "station" && a.zone !== "deep" && !free) return t("deepOps.lanesFrom");
  if (!isItemId(m.item)) return t("deepOps.pickItem");
  const out = !m.down;
  const i = h.lanes.findIndex((l) => l.item === m.item && l.out === out);
  if (i >= 0) {
    if (h.lanes[i]!.priority >= 2) h.lanes.splice(i, 1);
    else h.lanes[i]!.priority = 2;
  } else {
    if (!depot(h)) return t("deepOps.needDepot");
    if (h.lanes.length >= LANE.MAX) return t("deepOps.maxLanes", { n: LANE.MAX });
    h.lanes.push({ item: m.item, out, priority: 1 });
  }
  h.lanes.sort((x, y) => y.priority - x.priority);
}

/**
 * `dt` seconds of the supply convoy. One flies at a time: it takes its cargo out of the origin when it leaves and
 * puts it down when it lands; what does not fit goes back where it came from, so nothing is lost or made.
 */
export function convoyTick(h: HState, o: State, free: boolean, dt: number) {
  const c = h.convoy;
  if (c) {
    c.left = Math.max(0, c.left - dt);
    if (c.left) return;
    const toBase = c.out !== !!c.back;
    const n = Math.max(0, Math.min(c.qty, room(h, o, toBase, c.item)));
    const bin = toBase ? h.store : o.stock;
    if (n) {
      bin[c.item] = (bin[c.item] ?? 0) + n;
      c.qty -= n;
      if (!c.back) {
        h.ledger.freight += n;
        if (toBase) h.supplied++;
      }
    }
    if (!c.qty) delete h.convoy;
    else if (!c.back) {
      c.back = true;
      c.left = LANE.S;
    } // a convoy already sent home waits at its origin until there is room
    return;
  }
  if (!h.umbra || !depot(h) || !h.lanes.length) return;
  for (let k = 0; k < h.lanes.length; k++) {
    const i = (h.turn + k) % h.lanes.length;
    const lane = h.lanes[i]!;
    const from = lane.out ? o.stock : h.store;
    const cell = !free && lane.item === "fusion_cell" && lane.out ? 1 : 0;
    const qty = Math.min(LANE.QTY, (from[lane.item] ?? 0) - cell, room(h, o, lane.out, lane.item));
    if (qty <= 0) continue;
    if (!free) {
      if ((o.stock.fusion_cell ?? 0) < 1) return; // the convoy flies on one fusion cell from the station
      o.stock.fusion_cell = (o.stock.fusion_cell ?? 0) - 1;
    }
    from[lane.item] = (from[lane.item] ?? 0) - qty;
    h.convoy = { ...lane, qty, left: LANE.S };
    h.turn = i + 1;
    return;
  }
}
