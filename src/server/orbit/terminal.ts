import { isItemId } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import { entries } from "../../shared/orbit/catalog";
import type { Command, Pilot } from "../../shared/orbit/model";
import { isStore } from "../../shared/storage/types";
import { INVENTORY_CAP } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";
import type { Orbit } from "./Orbit";
export function terminal(o: Orbit, p: ServerPlayer, a: Pilot, m: Command) {
  const s = o.state,
    port = s.port!,
    item = m.item;
  if (m.op === "fuel" && a.zone === "ground") {
    const n = Math.min(10, p.inventory.fusion_cell ?? 0, 100 - s.fuel);
    const c = Math.min(10, p.inventory.coolant ?? 0, 100 - s.coolant);
    if (!n && !c) return t("orbitOps.loadFuel");
    if (n) p.inventory.fusion_cell! -= n;
    if (c) p.inventory.coolant! -= c;
    s.fuel += n;
    s.coolant += c;
    return;
  }
  if (m.op === "supply") {
    const store = o.factory.machines.all.get(m.index ?? -1);
    if (s.supply && s.supply === m.index) {
      delete s.supply;
      return;
    }
    if (!store || !isStore(store.type) || Math.hypot(store.x - port.x, store.z - port.z) > 36)
      return t("orbitOps.pickStore");
    s.supply = store.id;
    return;
  }
  if (!isItemId(item)) return t("orbitOps.pickMaterial");
  if (m.op === "route") {
    const machine = o.factory.machines.all.get(m.index ?? -1);
    const i = s.routes.findIndex((r) => r.store === m.index && r.item === item && r.down === !!m.down);
    if (i >= 0) {
      const r = s.routes[i]!;
      if (r.priority === 2) s.routes.splice(i, 1);
      else r.priority++;
    } else {
      if (
        !machine ||
        !isStore(machine.type) ||
        Math.hypot(machine.x - port.x, machine.z - port.z) > 36 ||
        s.routes.length >= 12
      )
        return t("orbitOps.needStore");
      s.routes.push({ item, store: machine.id, priority: 1, down: !!m.down });
    }
    s.routes.sort((a, b) => b.priority - a.priority);
    return;
  }
  if (m.op !== "transfer" || a.zone === "eva" || a.zone === "seat") return t("orbitOps.opUnavailable");
  if (m.hold ? !s.ship || s.time || s.up !== (a.zone === "station") : a.zone !== "station")
    return t("orbitOps.holdUnavailable");
  const bin = m.hold ? s.hold : s.stock;
  const [from, to] = m.down ? [bin, p.inventory] : [p.inventory, bin];
  const space = m.down
    ? INVENTORY_CAP - (to[item] ?? 0)
    : m.hold
      ? 300 - entries(to).reduce((n, [, v]) => n + v, 0)
      : 9999 - (to[item] ?? 0);
  const n = Math.min(50, from[item] ?? 0, space);
  if (n <= 0) return t("orbitOps.noStockOrRoom");
  from[item]! -= n;
  to[item] = (to[item] ?? 0) + n;
}
