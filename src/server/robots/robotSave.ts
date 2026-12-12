import { isItemId } from "../../shared/data/items";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import type { ServerJob } from "./jobs";
import { addInto } from "./supply";

type Machines = ReadonlyMap<number, MachineState>;

/** The saved jobs that still make sense: whole, and with their tower standing. */
export function soundJobs(saved: unknown, all: Machines): ServerJob[] {
  const list: Partial<ServerJob>[] = Array.isArray(saved) ? saved : [];
  return list.filter((j): j is ServerJob => {
    const whole = !!j?.view && Array.isArray(j.specs) && Array.isArray(j.costs) && Array.isArray(j.real) && !!j.held;
    return whole && all.get(j.view?.tower ?? -1)?.type === "roboport" && j.specs?.length === j.view?.pieces.length;
  });
}

/** Cargo that was in the air when the room was saved lands in its tower's buffer (nothing is lost on a restart). */
export function landTransit(saved: unknown, all: Machines) {
  const list: Array<[number, Inventory]> = Array.isArray(saved) ? saved : [];
  for (const [id, cargo] of list) {
    const tower = all.get(id);
    if (tower?.type !== "roboport") continue;
    const clean = Object.entries(cargo ?? {}).filter(([item, n]) => isItemId(item) && Number.isInteger(n) && n > 0);
    addInto(tower.items, Object.fromEntries(clean));
  }
}
