import type { ItemId } from "../data/items";
import { MACHINES } from "../data/machines";
import type { MachineState } from "../net/protocol";
import { cycleOf, MAKERS } from "../rules/production";
import { speedMult } from "./overclock";

export interface Rate {
  amount: number;
  /** Items a minute, or litres for pumps and gas collectors. */
  unit: "/min" | "L/min";
  item: ItemId | null;
}

/** What a machine turns out per minute at full power, its cores' speed included (null if it makes nothing now). */
export function ratePerMin(m: MachineState): Rate | null {
  const speed = speedMult(m);
  if (m.type === "extractor") return { amount: MACHINES.extractor.rate * 60 * speed, unit: "/min", item: m.ore };
  if (m.type.startsWith("pump") || m.type === "gas_collector")
    return { amount: MACHINES[m.type].rate * 60 * speed, unit: "L/min", item: null };
  const c = MAKERS.has(m.type) ? cycleOf(m) : undefined;
  return c ? { amount: (c.makes[1] * 60 * speed) / c.seconds, unit: "/min", item: c.makes[0] } : null;
}

/** "45", "7.5", "0.8" */
export const rateText = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, ""));
