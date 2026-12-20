import type { RailState } from "../trains/rails";
import type { TrainMode, TrainState } from "../trains/trainState";

export type { RailState } from "../trains/rails";
export type { StationStatus, TrainLeg, TrainMode, TrainRoute, TrainState, TrainStatus } from "../trains/trainState";

/** Laying track, and what a player changes on a train station from its page. */
export type TrainClientMsg =
  /** Lay a rail between two stations or pillars (each end uses its port facing the other). */
  | { t: "rail"; a: number; b: number }
  /** Place a rail pillar at (x, z) (over water: a bridge pier) and lay a rail to it from station or pillar `from`. */
  | { t: "railPillar"; from: number; x: number; z: number }
  | { t: "unrail"; rail: number }
  | { t: "train"; id: number; op: "mode"; mode: TrainMode }
  | { t: "train"; id: number; op: "line"; line: number }
  /** Put a train from the inventory on the station, or take the one stopped there back (with its cargo). */
  | { t: "train"; id: number; op: "deploy" | "retire" }
  /** Couple a tank wagon from the inventory to the train stopped at the station, or take its empty one back. */
  | { t: "train"; id: number; op: "tanker" }
  | { t: "train"; id: number; op: import("../freight/config").Action };

export type TrainServerMsg =
  | { t: "rails"; list: RailState[] }
  | { t: "unrail"; ids: number[] }
  /** `end`: where the next rail of a line starts (a pillar just placed, or the far end). */
  | { t: "railed"; ok: boolean; reason?: string; end?: number }
  /** Trains that departed, arrived, changed cargo or moved onto another rail (clients run them in between). */
  | { t: "trains"; list: TrainState[] }
  | { t: "untrain"; ids: number[] };
