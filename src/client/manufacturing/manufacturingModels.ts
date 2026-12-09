import * as THREE from "three";

/**
 * The manufacturer's model (tools/blender/machines/manufacturer.py), authored at game size (SCALE 1): its parts and
 * the points read from the script's constants.
 */
export const MANUFACTURING_PARTS = {
  manufacturer: ["manufacturer_body", "manufacturer_arm", "manufacturer_lamp", "manufacturer_screen"],
} as const;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const MANUFACTURING_ANCHORS = {
  /** manufacturer.py ARM: the welding arm's pivot on its pedestal (it turns around Y; the torch tip at local 0, 0.92, 0.96). */
  arm: v(1.02, 0.63, 0.6),
  armTip: v(0, 0.92, 0.96),
  /** manufacturer.py PORT (the roof insulator) and STACK (the stack's lip). */
  port: v(-2.1, 4.89, 1.5),
  stack: v(1.85, 6.4, -1.45),
};

/** Where cables land. */
export const MANUFACTURING_CABLE_PORTS = { manufacturer: MANUFACTURING_ANCHORS.port };
