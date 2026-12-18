import { Vector3 } from "three";
export const HYDRAULIC_PARTS = {
  pump2: ["pump2_body"],
  pump3: ["pump3_body"],
  pump4: ["pump4_body"],
  thermal: ["thermal_body"],
} as const;
export const HYDRAULIC_PORTS = {
  pump2: new Vector3(3.21, 3.54, -2),
  pump3: new Vector3(5, 5, -2),
  pump4: new Vector3(3.55, 5.95, -6.83),
  thermal: new Vector3(6.32, 5.8, -2.6),
};
