import type { MachineState } from "../../../shared/net/protocol";
import { stationFace, stationLook } from "../../trains/ui/stationFace";
import type { MachineLook } from "../MachineView";
import type { ScreenFace } from "../machineStatus";
import { droneFace, droneLook } from "./droneFace";
import { powerFace, powerLook } from "./powerFaces";

/** Machines whose lamps and display follow their own rules: solar panels, batteries, drone ports, train stations. */
export function specialLook(m: MachineState): MachineLook | null {
  if (m.type === "solar" || m.type === "battery") return powerLook(m);
  if (m.type === "drone_port") return droneLook(m);
  if (m.type === "train_station") return stationLook(m);
  return null;
}

export function specialFace(m: MachineState): ScreenFace | null {
  if (m.type === "solar" || m.type === "battery") return powerFace(m);
  if (m.type === "drone_port") return droneFace(m);
  if (m.type === "train_station") return stationFace(m);
  return null;
}
