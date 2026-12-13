import type { ItemId } from "../data/items";
import type { RoverState } from "./rover";
export type Drive = { t: "rover_drive"; braking: boolean; alt?: number } & Pick<
  RoverState,
  "id" | "x" | "y" | "z" | "yaw" | "pitch" | "roll" | "speed" | "steer"
>;
export type RoverClientMsg =
  | { t: "rover_place"; x: number; z: number; yaw: number; kind?: "hover" }
  | { t: "rover_board" | "rover_pickup" | "rover_horn"; id: number }
  | { t: "rover_exit" }
  | Drive
  | { t: "rover_lights"; id: number; on: boolean }
  | {
      t: "rover_op";
      id: number;
      op: "fuel" | "store" | "withdraw" | "same" | "collect";
      item?: ItemId;
      count?: number;
    };
export type RoverServerMsg =
  | { t: "rovers"; list: RoverState[] }
  | { t: "rover_remove"; id: number }
  | { t: "rover_horn"; id: number }
  | {
      t: "rover_result";
      ok: boolean;
      reason?: string;
      exit?: { x: number; y: number; z: number };
      correction?: RoverState;
    };
