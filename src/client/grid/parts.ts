import { Vector3 } from "three";
import type { GridType } from "../../shared/grid/catalog";

const pair = <T extends string>(id: T) => [`${id}_body`, `${id}_lamp`] as const;
const display = <T extends string>(id: T) => [...pair(id), `${id}_screen`] as const;
export const GRID_PARTS = {
  substation: display("substation"),
  control_room: display("control_room"),
  geothermal: display("geothermal"),
  battery_bank: display("battery_bank"),
  transformer: pair("transformer"),
  breaker: pair("breaker"),
  grid_socket: pair("grid_socket"),
} as const satisfies Record<GridType, readonly string[]>;
export const GRID_PORTS = {
  substation: new Vector3(0, 5.69, 0),
  control_room: new Vector3(0, 5.33, 0),
  geothermal: new Vector3(2.42, 7.26, 0),
  battery_bank: new Vector3(0, 4.53, 0),
  transformer: new Vector3(0, 6.49, 0),
  breaker: new Vector3(-0.32, 2.33, 0),
  grid_socket: new Vector3(0, 0.31, 0),
};
