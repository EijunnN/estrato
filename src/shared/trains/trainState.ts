import type { Inventory } from "../net/protocol";

/** A station fills the trains of its line (`load`) or empties them (`unload`). */
export type TrainMode = "load" | "unload";
export const isTrainMode = (v: unknown): v is TrainMode => v === "load" || v === "unload";

/**
 * What a train is doing: moving · loading / unloading at a station · departing (leaving in a few seconds) · idle
 * (at a loading station with nothing to take, or at a station of another line) · no_power (its station has none) ·
 * dest_full (every unloading station of its line is full or taken) · no_route (no station of its line it can reach).
 */
export type TrainStatus =
  | "moving"
  | "loading"
  | "unloading"
  | "departing"
  | "idle"
  | "no_power"
  | "dest_full"
  | "no_route";

/** A station's state for its screen and page: its train's, or inbound (one is on its way), or empty. */
export type StationStatus = TrainStatus | "inbound" | "empty";

/** One rail of a route, run from its `a` end to its `b` end, or backward (`rev`). */
export interface RouteStep {
  rail: number;
  rev: boolean;
}

/**
 * A trip between two stations: out of station `from` through its port `out`, along `steps` (through any pillar and
 * any other station on the way), into station `to` through its port `in`.
 */
export interface TrainRoute {
  from: number;
  out: number;
  steps: RouteStep[];
  to: number;
  in: number;
}

/**
 * A train on its way: `length` meters from the center of `route.from` to the center of `route.to`, `t` seconds
 * since it left (its position follows from them: motion.ts), `lead`: the locomotive goes first (else it pushes).
 */
export interface TrainLeg {
  route: TrainRoute;
  length: number;
  t: number;
  lead: boolean;
}

/**
 * An electric train: deployed at station `home` (it works that station's line), standing at station `at` (its
 * locomotive toward that station's port `head`) or on a `leg` between two, with up to TRAIN.CAPACITY units of cargo.
 */
export interface TrainState {
  id: number;
  home: number;
  origin?: number;
  line: number;
  at: number | null;
  head: number;
  leg: TrainLeg | null;
  cargo: Inventory;
  cars?: number;
  twin?: boolean;
  /** Its tank wagon, if one is coupled: up to TANKER.CAPACITY litres of one fluid (null: empty). */
  tank?: { fluid: import("../fluids/kinds").FluidKind | null; litres: number };
  status: TrainStatus;
  /** Seconds before it leaves the station it stands at (DWELL after the last item moved). */
  wait: number;
}
