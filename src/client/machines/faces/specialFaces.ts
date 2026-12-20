import { isGravity } from "../../../shared/gravity/catalog";
import type { MachineState } from "../../../shared/net/protocol";
import { isBigTank, isPetro } from "../../../shared/petro/types";
import { FRONTIER_TYPES, frontierFace, frontierLook } from "../../frontier/frontierFaces";
import { gravityFace, gravityLook } from "../../gravity/ui/gravityFaces";
import { gridFace } from "../../grid/panel";
import { tankFace } from "../../petro/displays/tank";
import { petroLook } from "../../petro/petroDrive";
import { REFINING_TYPES, refiningFace, refiningLook } from "../../refining/refiningFaces";
import { stationFace, stationLook } from "../../trains/ui/stationFace";
import { utilityFace, utilityLook } from "../../utility/utilityFaces";
import type { MachineLook } from "../MachineView";
import type { ScreenFace } from "../machineStatus";
import { droneFace, droneLook } from "./droneFace";
import { manufacturerFace, manufacturerLook } from "./manufacturerFace";
import { powerFace, powerLook } from "./powerFaces";

/** Machines whose lamps and display follow their own rules: solar, batteries, drone ports, stations, refining, manufacturer. */
export function specialLook(m: MachineState): MachineLook | null {
  if (
    m.type === "hydro" ||
    m.type === "solar" ||
    m.type === "battery" ||
    m.type === "battery_bank" ||
    m.type === "geothermal"
  )
    return powerLook(m);
  if (m.type === "drone_port") return droneLook(m);
  if (m.type === "train_station") return stationLook(m);
  if (REFINING_TYPES.has(m.type)) return refiningLook(m);
  if (m.type === "manufacturer") return manufacturerLook(m);
  if (m.type === "floodlight" || m.type === "radar_tower") return utilityLook(m);
  if (FRONTIER_TYPES.has(m.type)) return frontierLook(m);
  if (isGravity(m.type)) return gravityLook(m);
  if (isPetro(m.type)) return petroLook(m);
  return null;
}

export function specialFace(m: MachineState, power: number): ScreenFace | null {
  if (m.type === "control_room" || m.type === "substation") return gridFace(m);
  if (isBigTank(m.type)) return tankFace(m);
  if (
    m.type === "hydro" ||
    m.type === "solar" ||
    m.type === "battery" ||
    m.type === "battery_bank" ||
    m.type === "geothermal"
  )
    return powerFace(m);
  if (m.type === "drone_port") return droneFace(m);
  if (m.type === "train_station") return stationFace(m);
  if (REFINING_TYPES.has(m.type)) return refiningFace(m, power);
  if (m.type === "manufacturer") return manufacturerFace(m, power);
  if (m.type === "floodlight" || m.type === "radar_tower") return utilityFace(m, power);
  if (FRONTIER_TYPES.has(m.type)) return frontierFace(m);
  if (isGravity(m.type)) return gravityFace(m, power);
  return null;
}
