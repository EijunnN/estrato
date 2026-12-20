import type { ItemId } from "../../shared/data/items";
import { storeSize } from "../../shared/freight/config";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import type { RailState } from "../../shared/trains/rails";
import type { TrainMode, TrainState, TrainStatus } from "../../shared/trains/trainState";
import { total } from "../machines/consumers";
import { type Found, findRoute } from "./trainRoutes";

/** What a stopped train needs to know of the room to pick its next trip. */
export interface DockCtx {
  machines: ReadonlyMap<number, MachineState>;
  rails: ReadonlyMap<number, RailState>;
  /** Is station `id` taken by a train other than `self` (stopped there, or on its way)? */
  taken(id: number, self: number): boolean;
  /** Litres of what the train's tank wagon carries that station `id`'s liquid stations could take. */
  wet?(id: number, tr: TrainState): number;
}

/** Move up to `n` units from one inventory into another (largest stack first); returns how many moved. */
export function shift(from: Inventory, to: Inventory, n: number): number {
  let left = n;
  const stacks = (Object.entries(from) as [ItemId, number][]).sort((a, b) => b[1] - a[1]);
  for (const [item, have] of stacks) {
    if (left <= 0) break;
    const k = Math.min(have, left);
    from[item] = have - k;
    if (!from[item]) delete from[item];
    to[item] = (to[item] ?? 0) + k;
    left -= k;
  }
  return n - left;
}

/** Room left in a station's store. */
export const stationRoom = (m: MachineState) => storeSize(m) - total(m.items);

/**
 * Where a train stopped at station `s` (doing `act` there: its line's mode, or nothing at another line's station)
 * goes next, or why it stays:
 *  - with cargo, to the nearest free unloading station of its line with room; if there is none and it stands at a full
 *    unloading station, back to a loading one with what is left (nothing is ever dropped);
 *  - empty, it waits at a loading station for something to take, or heads for the nearest free loading station.
 */
export function nextTrip(tr: TrainState, s: MachineState, act: TrainMode | null, ctx: DockCtx): Found | TrainStatus {
  const ofLine = (mode: TrainMode) => (m: MachineState) => m.trainLine === tr.line && m.trainMode === mode;
  const free = (mode: TrainMode) => (m: MachineState) => ofLine(mode)(m) && !ctx.taken(m.id, tr.id);
  const go = (accept: (m: MachineState) => boolean) => findRoute(s, ctx.machines, ctx.rails.values(), accept, tr.head);
  const stops = s.freight?.stops;
  const valid = (id: number) => {
    const m = ctx.machines.get(id);
    return m?.type === "train_station" && m.trainLine === s.trainLine && m.trainMode !== s.trainMode;
  };
  if (stops?.length && s.freight && !valid(stops[0]!)) s.freight.stops = stops.filter(valid);
  const pinned = s.freight?.stops?.[0] ?? (s.freight?.route && valid(s.freight.route) ? s.freight.route : undefined);
  if (pinned && act && (act === "unload" || total(tr.cargo) > 0 || tr.tank?.litres)) {
    const dest = pinned;
    const mode = act === "load" ? "unload" : "load";
    if (ctx.taken(dest, tr.id)) return "dest_full";
    return go((m) => m.id === dest && ofLine(mode)(m)) ?? "no_route";
  }
  const litres = tr.tank?.litres ?? 0;
  if (total(tr.cargo) > 0 || litres > 0) {
    const fits = (m: MachineState) =>
      (total(tr.cargo) > 0 && stationRoom(m) > 0) || (litres > 0 && (ctx.wet?.(m.id, tr) ?? 0) > 0);
    const drop = go((m) => free("unload")(m) && fits(m));
    if (drop) return drop;
    if (act === "unload") return go(free("load")) ?? "dest_full";
    return go(ofLine("unload")) ? "dest_full" : "no_route";
  }
  if (act === "load") return "idle";
  return go(free("load")) ?? (go(ofLine("load")) ? "dest_full" : "no_route");
}
