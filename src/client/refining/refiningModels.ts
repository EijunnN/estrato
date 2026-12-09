import * as THREE from "three";

/**
 * Models of the refining block (tools/blender/machines: fluid_tank.py, gas_collector.py, refinery.py, reactor.py),
 * authored at game size (SCALE 1): their parts and the points read from the constants in each script.
 */
export const REFINING_PARTS = {
  fluid_tank: ["fluid_tank_body", "fluid_tank_level", "fluid_tank_lamp", "fluid_tank_screen"],
  gas_collector: ["gas_collector_body", "gas_collector_rotor", "gas_collector_lamp", "gas_collector_screen"],
  refinery: ["refinery_body", "refinery_lamp", "refinery_screen"],
  reactor: ["reactor_body", "reactor_core", "reactor_lamp", "reactor_screen"],
} as const;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const REFINING_ANCHORS = {
  /** fluid_tank.py LEVEL: the bottom of the sight glass (scaled up by the fill). */
  tankLevel: v(0.83, 1.0, 1.87),
  /** gas_collector.py ROTOR (the fan in the top shroud, spins around Y) and PORT. */
  collectorRotor: v(0, 5.5, 0),
  collectorPort: v(0.62, 3.4, -1.55),
  /** refinery.py PORT and STACK (the chimney's lip). */
  refineryPort: v(1.85, 3.12, 1.3),
  refineryStack: v(1.7, 6.4, -0.05),
  /** reactor.py PORT, CORE (the core behind the windows) and STEAM (the cooling tower's lip). */
  reactorPort: v(3.05, 2.98, 0.6),
  reactorCore: v(0, 2.32, 2.0),
  reactorSteam: v(0, 9.2, -1.85),
};

/** Where cables land (the tank needs no power). */
export const REFINING_CABLE_PORTS = {
  fluid_tank: null,
  gas_collector: REFINING_ANCHORS.collectorPort,
  refinery: REFINING_ANCHORS.refineryPort,
  reactor: REFINING_ANCHORS.reactorPort,
};
