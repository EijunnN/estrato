import { isItemId } from "../../shared/data/items";
import { roadLength } from "../../shared/freight/config";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import type { WorldGen } from "../../shared/world/worldgen";
import { restoreService } from "../heavy/restore";
import { cleanTank } from "../trains/tankers";

/** Road endpoints must exist before computing refunds. Signals come from live reservations. */
export function restoreFreight(all: Map<number, MachineState>, world: WorldGen) {
  for (const m of all.values()) {
    const { freight: f, road: r } = m;
    delete m.receivingTruck;
    delete m.red;
    delete m.consist;
    delete m.freight;
    delete m.road;
    if (m.type !== "train_station") continue;
    const station = (id: number) => {
      const b = all.get(id);
      return b?.type === "train_station" && b !== m ? b : undefined;
    };
    if (f)
      m.freight = {
        ...(f.priority === true ? { priority: true } : {}),
        ...(f.hub === true ? { hub: true } : {}),
        ...(f.dwell === 15 || f.dwell === 30 || f.dwell === 3 ? { dwell: f.dwell } : {}),
        ...(f.route !== undefined && station(f.route) ? { route: f.route } : {}),
      };
    if (f && m.freight) {
      if (f.service) m.freight.service = restoreService(m, f.service, all, world);
      if (f.interval === 30 || f.interval === 60) {
        m.freight.interval = f.interval;
        m.freight.cooldown = Number.isFinite(f.cooldown) ? Math.max(0, Math.min(f.interval, f.cooldown!)) : 0;
      }
      if (Array.isArray(f.stops)) m.freight.stops = [...new Set(f.stops.filter((id) => station(id)))].slice(0, 6);
    }
    if (!r) continue;
    const b = station(r.to);
    if (!b) continue;
    const len = roadLength(m, b);
    if (!(len >= 24 && len <= 480)) continue;
    const cargo: Inventory = {};
    let left = 180;
    for (const [id, n] of Object.entries(r.cargo ?? {})) {
      if (!left || !isItemId(id) || !Number.isSafeInteger(n) || n <= 0) continue;
      cargo[id] = Math.min(left, n);
      left -= cargo[id];
    }
    const tank = left === 180 ? cleanTank(r.tank) : undefined;
    if (tank) tank.litres = Math.min(1200, tank.litres);
    m.road = {
      ...(tank ? { tank } : {}),
      to: b.id,
      cargo,
      returning: !tank?.litres && left === 180 && r.returning === true,
      cost: Math.ceil(len / 4),
      progress: Number.isFinite(r.progress) ? Math.max(0, Math.min(1, r.progress)) : 0,
      delivered: (tank ? Number.isFinite(r.delivered) : Number.isSafeInteger(r.delivered))
        ? Math.max(0, r.delivered)
        : 0,
    };
  }
}
