import type { Inventory } from "../net/protocol";
import type { Minute, Transport } from "./contracts";

export interface Progress extends Minute {
  integrated?: boolean;
  classic?: boolean;
  opened?: boolean;
  service?: number;
  step: number;
  revision: number;
  active: boolean;
  cargo: Inventory;
  orbit: Inventory;
  rail: number;
  road: number;
  drone: number;
  supply: number;
  streak: number;
  certified: boolean;
  parallel: number;
  elapsed: number;
  batch: Inventory;
}
export const fresh = (): Progress => ({
  step: 0,
  revision: 0,
  active: false,
  cargo: {},
  orbit: {},
  rail: 0,
  road: 0,
  drone: 0,
  supply: 0,
  streak: 0,
  certified: false,
  parallel: 0,
  elapsed: 0,
  batch: {},
});
export type Sample = { made: Inventory; sent: Inventory } & Record<Transport, number>;
export const sample = (): Sample => ({ made: {}, sent: {}, rail: 0, road: 0, drone: 0 });
export interface Report extends Progress {
  running: number;
  lastService?: number;
  received?: boolean;
  blockedBy?: number;
  lastParallel: number;
  recent: Sample;
  history: Inventory[];
  last: Inventory | null;
  /** The last minute's fluids, power and clog time (petrochemical projects). */
  lastMinute?: Minute | null;
}
export type Order = { t: "industry"; revision: number; active: boolean };
export type Update = { t: "industry"; report: Report };
