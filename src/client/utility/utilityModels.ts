import * as THREE from "three";

/**
 * The utility towers' models (tools/blender/machines/floodlight.py and radar_tower.py), authored at game size
 * (SCALE 1): their parts and the points read from the scripts' constants.
 */
export const UTILITY_PARTS = {
  floodlight: ["floodlight_body", "floodlight_heads", "floodlight_lamp", "floodlight_screen"],
  radar_tower: ["radar_tower_body", "radar_tower_dish", "radar_tower_lamp", "radar_tower_screen"],
} as const;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const UTILITY_ANCHORS = {
  /** floodlight.py HEADS: the reflector bar's center (it faces +Z, tilted down) and PORT (insulator on the mast). */
  heads: v(0, 10.55, 0.42),
  floodPort: v(0, 6.2, -0.42),
  /** radar_tower.py DISH: the dish's pivot over the platform (it turns around Y) and PORT. */
  dish: v(0, 11.8, 0),
  radarPort: v(1.05, 7.65, 0),
};

/** Where cables land. */
export const UTILITY_CABLE_PORTS = { floodlight: UTILITY_ANCHORS.floodPort, radar_tower: UTILITY_ANCHORS.radarPort };
