import type { DroneState } from "../drones/flight";

export type { DronePhase, DroneState, Vec3 } from "../drones/flight";

/** A drone port sends its drone with what it is given (`send`), or takes in what drones bring (`receive`). */
export type DroneMode = "send" | "receive";
export const isDroneMode = (v: unknown): v is DroneMode => v === "send" || v === "receive";

/**
 * A drone port's state as players read it (the server keeps it current; MachineState.droneStatus):
 * none: no drone on it · dock: on the pad, waiting for a load · away: flying · charging: just back, charging ·
 * no_power: its network gives nothing · no_target: no receiving port on its channel · full: every receiver is full ·
 * receive: waiting for drones · inbound: a drone is on its way to it · standby: paused by a player (sends nothing).
 */
export type DroneStatus =
  | "none"
  | "dock"
  | "away"
  | "charging"
  | "no_power"
  | "no_target"
  | "full"
  | "receive"
  | "inbound"
  | "standby";

/** What a player changes on a drone port from its page: send / receive, its channel, putting a drone on or off. */
export type DroneClientMsg =
  | { t: "drone"; id: number; op: "mode"; mode: DroneMode }
  | { t: "drone"; id: number; op: "channel"; channel: number }
  | { t: "drone"; id: number; op: "install" | "remove" };

export type DroneServerMsg = { t: "drones"; list: DroneState[] } | { t: "undrone"; ids: number[] };
