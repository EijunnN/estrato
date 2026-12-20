import type { Mesh } from "three";
import { Vector3 } from "three";
import type { MachineType } from "../../../shared/data/machines";
import { drivePetro } from "../../petro/petroDrive";
import type { MachineLook } from "../MachineView";
export const MILL_PARTS = {
  excavator: ["excavator_body", "excavator_rotor", "excavator_lamp"],
  extractor2: ["extractor2_body", "extractor2_rotor", "extractor2_lamp"],
  extractor3: ["extractor3_body", "extractor3_rotor", "extractor3_lamp"],
  crusher: ["crusher_body", "crusher_rotor", "crusher_lamp"],
  rolling_mill: ["rolling_mill_body", "rolling_mill_rotor", "rolling_mill_lamp", "rolling_mill_lower"],
  wire_mill: ["wire_mill_body", "wire_mill_rotor", "wire_mill_lamp"],
  foundry: ["foundry_body", "foundry_rotor", "foundry_lamp"],
  mixer: ["mixer_body", "mixer_rotor", "mixer_lamp"],
  concrete_plant: ["concrete_plant_body", "concrete_plant_rotor", "concrete_plant_lamp"],
  press: ["press_body", "press_rotor", "press_lamp"],
  chip_fab: ["chip_fab_body", "chip_fab_rotor", "chip_fab_lamp", "chip_fab_glass"],
} as const;
export const MILL_PORTS = {
  excavator: new Vector3(2.2, 3.55, -1.9),
  extractor2: new Vector3(2.2, 3.55, -1.9),
  extractor3: new Vector3(2.2, 3.55, -1.9),
  crusher: new Vector3(2.2, 3.55, -1.9),
  rolling_mill: new Vector3(2.2, 3.55, -1.9),
  wire_mill: new Vector3(2.2, 3.55, -1.9),
  foundry: new Vector3(2.2, 3.55, -1.9),
  mixer: new Vector3(2.2, 3.55, -1.9),
  concrete_plant: new Vector3(2.2, 3.55, -1.9),
  press: new Vector3(2.2, 3.55, -1.9),
  chip_fab: new Vector3(2.2, 3.55, -1.9),
};

export function inMill(type: string): type is keyof typeof MILL_PARTS {
  return Object.hasOwn(MILL_PARTS, type);
}
/** Move a workshop's or a G11 machine's parts with the work done; false for any other machine. */
export function driveParts(type: MachineType, meshes: ReadonlyMap<string, Mesh>, spin: number, look: MachineLook) {
  if (!inMill(type)) return drivePetro(type, meshes, spin, look);
  const part = meshes.get(`${type}_rotor`);
  if (part) drive(type, part, spin);
  if (type === "rolling_mill" && part) {
    const lower = meshes.get("rolling_mill_lower");
    if (lower) {
      lower.position.y = 1.514;
      // Match the surface speed of the 34 cm upper roll on the 33 cm lower one.
      lower.rotation.x = -part.rotation.x * (34 / 33);
    }
  }
  return true;
}
function drive(type: keyof typeof MILL_PARTS, part: Mesh, spin: number) {
  switch (type) {
    case "excavator":
      part.position.set(0, 4.76, 0.86);
      part.rotation.set(spin * 0.89, 0.79, 0, "YXZ");
      break;
    case "crusher":
      part.position.y = 2.33;
      part.rotation.x = spin * 4;
      break;
    case "rolling_mill":
      part.position.y = 2.21;
      part.rotation.x = -spin * 3;
      break;
    case "wire_mill":
      part.position.y = 2.54;
      part.rotation.x = spin * 2;
      break;
    case "concrete_plant":
      part.position.set(0, 1.72, 1.42);
      part.rotation.x = spin * 1.7;
      break;
    case "press":
      part.position.y = -0.4 + 0.4 * Math.cos(spin * 3);
      break;
    default:
      part.rotation.y = spin * (type.startsWith("extractor") ? 4 : 1.8);
  }
}
