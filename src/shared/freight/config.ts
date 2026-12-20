import type { Inventory, MachineState } from "../net/protocol";
import type { TrainState } from "../trains/trainState";
import { orders, type Service } from "./fleet";
export const actions = [...orders, "boxcar", "twin", "priority", "dwell", "route", "road", "hub"] as const;
export type Action = (typeof actions)[number];
export type Freight = {
  priority?: boolean;
  dwell?: number;
  route?: number;
  hub?: boolean;
  service?: Service;
  stops?: number[];
  interval?: number;
  cooldown?: number;
};
export type Road = {
  to: number;
  cost: number;
  tank?: NonNullable<TrainState["tank"]>;
  progress: number;
  returning: boolean;
  cargo: Inventory;
  delivered: number;
};

export const traction = (t: TrainState) => (t.twin ? 1.15 : 1);
export const capacity = (t: TrainState) => 300 * (1 + (t.cars ?? 0));
export const storeSize = (m: MachineState) => (m.freight?.hub ? 3600 : 600);
export const dwell = (m: MachineState) => m.freight?.dwell ?? 3;
export const roadLength = (a: MachineState, b: MachineState) => Math.hypot(a.x - b.x, a.z - b.z);
export function destinations(m: MachineState, all: Iterable<MachineState>) {
  return [...all]
    .filter(
      (s) => s.type === "train_station" && s.id !== m.id && s.trainLine === m.trainLine && s.trainMode !== m.trainMode,
    )
    .sort((a, b) => a.id - b.id);
}
export function nextStop(m: MachineState, all: Iterable<MachineState>) {
  const options = destinations(m, all);
  return options[options.findIndex((o) => o.id === m.freight?.route) + 1]?.id;
}
