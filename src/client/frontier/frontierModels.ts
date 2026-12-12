import * as THREE from "three";

/**
 * Models of the v24 block (tools/blender/machines: roboport.py, logic_sensor.py, power_switch.py, sign_panel.py,
 * capsule.py, constructor_bot.py), authored at game size: their parts and the points read from each script.
 */
export const FRONTIER_PARTS = {
  logic_sensor: ["logic_sensor_body", "logic_sensor_lamp"],
  power_switch: ["power_switch_body", "power_switch_lever", "power_switch_lamp"],
  sign_panel: ["sign_panel_body", "sign_panel_screen"],
  roboport: ["roboport_body", "roboport_ring", "roboport_lamp", "roboport_screen"],
} as const;
/** The crashed capsule (client/capsules) and the construction mini-drone (client/robots). */
export const CAPSULE_PARTS = ["capsule_body", "capsule_hatch", "capsule_beacon"] as const;
export const BOT_PARTS = ["constructor_bot_body", "constructor_bot_rotor"] as const;
export const FRONTIER_EXTRA = [...CAPSULE_PARTS, ...BOT_PARTS] as const;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const FRONTIER_ANCHORS = {
  /** roboport.py PORT, RING (the antenna ring, turns around Y) and DOCK (where its bots take off). */
  roboportPort: v(0, 4.5, -1.05),
  roboportRing: v(0, 7.55, 0),
  roboportDock: v(0, 8.7, 0),
  sensorPort: v(-0.36, 2.2, 0),
  /** power_switch.py PORT and LEVER (hinged at its top: 0 closed, -1 rad open). */
  switchPort: v(-0.26, 2.7, -0.05),
  switchLever: v(0, 1.66, 0.36),
  /** capsule.py HATCH (hinge: 0 closed, -1.9 rad open), BEACON (its lamp) and SOCKET (where a cable plugs in). */
  capsuleHatch: v(0, 1.332, 1.275),
  capsuleBeacon: v(0.26, 2.46, -0.208),
  capsuleSocket: v(0.571, 1.694, 0.742),
};
/** constructor_bot.py ROTORS: the four rotor hubs. */
export const BOT_ROTORS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.22, 0.2, -0.22],
  [-0.22, 0.2, 0.22],
  [0.22, 0.2, -0.22],
  [0.22, 0.2, 0.22],
];

/** Where cables land (the sign needs none). */
export const FRONTIER_CABLE_PORTS = {
  logic_sensor: FRONTIER_ANCHORS.sensorPort,
  power_switch: FRONTIER_ANCHORS.switchPort,
  sign_panel: null,
  roboport: FRONTIER_ANCHORS.roboportPort,
};
