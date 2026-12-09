import type { MachineState } from "../../../shared/net/protocol";
import { REFINING_TYPES, refiningFace, refiningLook } from "../../refining/refiningFaces";
import { stationFace, stationLook } from "../../trains/ui/stationFace";
import type { MachineLook } from "../MachineView";
import type { ScreenFace } from "../machineStatus";
import { droneFace, droneLook } from "./droneFace";
import { powerFace, powerLook } from "./powerFaces";

/** Machines whose lamps and display follow their own rules: solar panels, batteries, drone ports, train stations, refining. */
export function specialLook(m: MachineState): MachineLook | null {
  if (m.type === "solar" || m.type === "battery") return powerLook(m);
  if (m.type === "drone_port") return droneLook(m);
  if (m.type === "train_station") return stationLook(m);
  if (REFINING_TYPES.has(m.type)) return refiningLook(m);
  return null;
}

export function specialFace(m: MachineState, power: number): ScreenFace | null {
  if (m.type === "solar" || m.type === "battery") return powerFace(m);
  if (m.type === "drone_port") return droneFace(m);
  if (m.type === "train_station") return stationFace(m);
  if (REFINING_TYPES.has(m.type)) return refiningFace(m, power);
  return null;
}
