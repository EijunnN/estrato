import { diagnosis } from "../control/status";
import type { ItemId } from "../data/items";
import type { MachineState } from "../net/protocol";
import { speedMult } from "../overclock/overclock";
import { cycleOf } from "../rules/production";
import { capacity } from "./contracts";

interface Line {
  capacity: number;
  working: number;
  installed: number;
  stops: Map<string, number>;
}
/** Theoretical units/min at full supply. Do not confuse installed capacity with measured output. */
export function lines(machines: Iterable<MachineState>, step: number) {
  const result = new Map<ItemId, Line>();
  for (const machine of machines) {
    const c = cycleOf(machine);
    if (!c) continue;
    const [item, n] = c.makes;
    const line = result.get(item) ?? { capacity: 0, working: 0, installed: 0, stops: new Map<string, number>() };
    line.installed++;
    line.capacity += (60 * n * speedMult(machine) * (machine.type === "manufacturer" ? capacity(step) : 1)) / c.seconds;
    if (machine.working) line.working++;
    else {
      const why = diagnosis(machine);
      if (why) line.stops.set(why, (line.stops.get(why) ?? 0) + 1);
    }
    result.set(item, line);
  }
  return result;
}
