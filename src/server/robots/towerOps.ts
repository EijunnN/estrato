import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { botsOf } from "../../shared/robots/robots";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { Fleet } from "./Fleet";

const USE_REACH = 4.5;

/** Load a bot into a tower, take one out, or collect what jobs left in its buffer; null when done, else why not. */
export function towerOp(sim: MachineSim, d: BuildDeps, fleet: Fleet, p: ServerPlayer, id: number, op: unknown) {
  const m = sim.all.get(id);
  if (m?.type !== "roboport" || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES.roboport.radius + USE_REACH)
    return "Demasiado lejos de la torre";
  if (op === "add") {
    if (botsOf(m) >= MACHINES.roboport.capacity) return `La torre ya aloja ${MACHINES.roboport.capacity} mini-drones`;
    if ((p.inventory.constructor_bot ?? 0) < 1) return "No llevas ningún mini-dron constructor";
    p.inventory.constructor_bot = (p.inventory.constructor_bot ?? 0) - 1;
    m.input.constructor_bot = botsOf(m) + 1;
    d.syncInventory(p);
  } else if (op === "remove") {
    if (!botsOf(m)) return "La torre no tiene mini-drones";
    if (fleet.flying(m.id)) return "Sus mini-drones están en vuelo: espera a que vuelvan";
    if (!d.fits(p, [["constructor_bot", 1]])) return "Inventario lleno";
    m.input.constructor_bot = botsOf(m) - 1;
    d.give(p, "constructor_bot", 1);
  } else if (op === "collect") {
    let moved = 0;
    for (const [item, n] of Object.entries(m.items) as [ItemId, number][]) {
      const got = d.give(p, item, n);
      m.items[item] = n - got;
      if (!m.items[item]) delete m.items[item];
      moved += got;
    }
    if (!moved) return "El búfer de la torre está vacío o no te cabe";
  } else return "Orden desconocida";
  sim.touch(m.id);
  return null;
}
