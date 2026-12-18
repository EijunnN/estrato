import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { MachineType } from "../../shared/data/machines";
import { FRONTIER_CABLE_PORTS, type FRONTIER_EXTRA, FRONTIER_PARTS } from "../frontier/frontierModels";
import { type ANOMALY_PARTS, type HOVER_PARTS, LATE_CABLES, LATE_PARTS, LATE_URLS } from "../gravity/parts";
import { MANUFACTURING_CABLE_PORTS, MANUFACTURING_PARTS } from "../manufacturing/manufacturingModels";
import { REFINING_CABLE_PORTS, REFINING_PARTS } from "../refining/refiningModels";
import { UTILITY_CABLE_PORTS, UTILITY_PARTS } from "../utility/utilityModels";
import { HYDRAULIC_PARTS, HYDRAULIC_PORTS } from "./shape/models";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const machinesUrl = "/assets/machines/machines.glb";
/** Machine parts authored in Blender. UV screens use MachineScreen. */
export const MACHINE_PARTS = {
  extractor: [
    ...["extractor_base", "extractor_drill", "extractor_head"],
    ...["extractor_beacon", "extractor_fill", "extractor_screen"],
  ],
  generator: ["generator_body", "generator_flywheel", "generator_fire", "generator_coils", "generator_screen"],
  pole: ["pole_body", "pole_lamp"],
  smelter: ["smelter_body", "smelter_core", "smelter_fan", "smelter_lamp", "smelter_screen"],
  storage2: ["storage2_body", "storage2_fill", "storage2_screen"],
  storage3: ["storage3_body", "storage3_fill", "storage3_screen"],
  storage4: ["storage4_body", "storage4_fill", "storage4_screen", "storage4_rotor"],
  storage: ["storage_body", "storage_fill", "storage_screen"],
  support: ["support_body"],
  splitter: ["splitter_body"],
  merger: ["merger_body"],
  assembler: ["assembler_body", "assembler_press", "assembler_lamp", "assembler_screen"],
  hydro: ["hydro_body", "hydro_rotor", "hydro_screen"],
  ...HYDRAULIC_PARTS,
  pump: ["pump_body", "pump_rotor", "pump_lamp", "pump_screen"],
  turbine: ["turbine_body", "turbine_rotor", "turbine_lamp", "turbine_screen"],
  pipe_support: ["pipe_support_body"],
  nexus: ["nexus_body", "nexus_ring", "nexus_lamp", "nexus_screen"],
  smart_splitter: ["smart_splitter_body"],
  lift: ["lift_body", "lift_belt", "lift_lamp"],
  solar: ["solar_body", "solar_panel", "solar_lamp", "solar_screen"],
  battery: ["battery_body", "battery_fill", "battery_lamp", "battery_screen"],
  drone_port: ["drone_port_body", "drone_port_lamp", "drone_port_screen"],
  power_tower: ["power_tower_body", "power_tower_insulators"],
  train_station: ["train_station_body", "train_station_lamp", "train_station_screen"],
  rail_pillar: ["rail_pillar_body"],
  ...REFINING_PARTS,
  ...MANUFACTURING_PARTS,
  ...UTILITY_PARTS,
  ...FRONTIER_PARTS,
  fusion: ["fusion_body", "fusion_rotor", "fusion_screen"],
  annihilator: ["annihilator_body", "annihilator_rotor", "annihilator_screen"],
  deep_drill: ["deep_drill_body", "deep_drill_rotor", "deep_drill_screen"],
  cryostat: ["cryostat_body", "cryostat_rotor", "cryostat_screen"],
  cooling_tower: ["cooling_tower_body", "cooling_tower_rotor", "cooling_tower_screen"],
  accelerator: ["accelerator_body", "accelerator_rotor", "accelerator_screen"],
  containment: ["containment_body", "containment_rotor", "containment_screen"],
  quantum_fab: ["quantum_fab_body", "quantum_fab_rotor", "quantum_fab_screen"],
  ...LATE_PARTS,
} as const satisfies Record<MachineType, readonly string[]>;
/** The cargo drone's meshes (tools/blender/drone_model.py), put together by client/drones/DroneView. */
export const DRONE_PARTS = ["drone_body", "drone_rotor", "drone_pod", "drone_lights"] as const;
/** The train (tools/blender/train_model.py) and the pillars' legs (rail_pillar.py), put together by client/trains. */
export const TRAIN_PARTS = [
  ...["train_loco", "train_loco_lights", "train_wagon", "train_wagon_fill", "train_bogie", "rail_pillar_leg"],
] as const;
export const ROVER_PARTS = ["rover_body", "rover_wheel"] as const;
export type MachinePart =
  | (typeof ROVER_PARTS | typeof HOVER_PARTS | typeof ANOMALY_PARTS)[number]
  | (typeof MACHINE_PARTS)[MachineType][number]
  | (typeof DRONE_PARTS)[number]
  | (typeof FRONTIER_EXTRA)[number]
  | (typeof TRAIN_PARTS)[number];
/** The built-in display meshes (textured by MachineScreen). */
export const isScreen = (part: MachinePart) => part.endsWith("_screen");
/** Design-to-world scales (other models are authored in metres). */
type Scale = readonly [number, number, number];
const SCALE = {
  extractor: [1.5, 1.8, 1.5],
  generator: [1.65, 1.65, 1.65],
  pole: [1.45, 1.45, 1.45],
  smelter: [1.65, 1.65, 1.65],
  storage: [1.65, 1.65, 1.65],
} satisfies Partial<Record<MachineType, Scale>>;
/** Every other machine is exported at game size. */
const at = (type: MachineType, x: number, y: number, z: number) => {
  const [sx, sy, sz] = (SCALE as Partial<Record<MachineType, Scale>>)[type] ?? [1, 1, 1];
  return new THREE.Vector3(x * sx, y * sy, z * sz);
};
/** Where animated parts sit / pivot and cables land (machine space, game size). */
export const MACHINE_ANCHORS = {
  extractorFillY: 0.55 * SCALE.extractor[1],
  extractorPort: at("extractor", -0.5, 3.62, 0.35),
  generatorFlywheel: at("generator", 0.95, 0.78, 0.6),
  generatorPort: at("generator", 0.95, 1.62, -0.28),
  polePort: at("pole", 0, 4.92, 0),
  smelterPort: at("smelter", 0.35, 2.52, 0.32),
  smelterFan: at("smelter", -0.2, 2.2, 0.1),
  storageFillY: 0.66 * SCALE.storage[1],
  /** PORT in assembler.py: FLOOR (0.38) + wall (2.7) + roof (0.46) + insulator (0.42). */
  assemblerPort: at("assembler", -1.7, 3.96, -1.2),
  /** How far the press head drops onto the die. */
  assemblerStroke: 0.15,
  // Where machine effects come from (fx/MachineSmoke): read from the Blender scripts, times their SCALE.
  /** generator.py CHIMNEY, just above the pipe's lip (under the rain cap). */
  generatorSmoke: at("generator", 0.3, 3.0, -0.28),
  /** smelter.py: the exhaust stack's lip (stack at (0.3, -0.2), top at TOP + 1.245). */
  smelterSmoke: at("smelter", 0.3, 3.42, -0.2),
  /** extractor.py: the collar where the auger goes through the base, and the rim of its concrete pad. */
  extractorDust: at("extractor", 0, 0.34, 0),
  extractorRim: 1.95 * SCALE.extractor[0],
  /** assembler.py: the die under the press (ROOF + 0.17). */
  assemblerDie: at("assembler", 0, 3.71, 0),
  /** pump.py PORT and ROTOR (the impeller fan on the motor, spins around Y). */
  pumpPort: at("pump", -1.2, 3.05, -0.9),
  pumpRotor: at("pump", 0, 2.62, -0.45),
  /** turbine.py PORT, ROTOR (the coupling between turbine and alternator, spins around X) and STEAM (stack lip). */
  turbinePort: at("turbine", 2.6, 3.62, 1.8),
  turbineRotor: at("turbine", 1.25, 1.55, 0.6),
  turbineSteam: at("turbine", -1.2, 7.15, -1.55),
  /** lift.py BELT_PITCH: the bucket chain slides by up to one pitch, then wraps (seamless). */
  liftPitch: 0.3,
  /** solar.py PIVOT (the array tilts around X there) and PORT (its insulator). */
  solarPanel: at("solar", 0, 1.75, 0),
  solarPort: at("solar", -1.0, 2.6, -1.15),
  /** battery.py FILL_Y (the charge gauge, 1 m tall, scaled by the charge) and PORT. */
  batteryFillY: 0.55,
  batteryPort: at("battery", 0.55, 2.68, -0.45),
  /** drone_port.py PORT (the tower's roof insulator). */
  dronePortPort: at("drone_port", 0.55, 4.66, -2.8),
  /** power_tower.py PORT (the clamp under the middle insulator string of the top arm). */
  towerPort: at("power_tower", 0, 14.21, 0),
  /** train_station.py PORT (on the roof, over the platform). */
  stationPort: at("train_station", 3.7, 6.0, -5.6),
};

/** Where cables land on each machine (storage and the belt pieces take none). */
export const CABLE_PORTS: Record<MachineType, THREE.Vector3 | null> = {
  ...LATE_CABLES,
  extractor: MACHINE_ANCHORS.extractorPort,
  generator: MACHINE_ANCHORS.generatorPort,
  pole: MACHINE_ANCHORS.polePort,
  smelter: MACHINE_ANCHORS.smelterPort,
  storage: null,
  ...{ storage2: null, storage3: null, storage4: null },
  support: null,
  splitter: null,
  merger: null,
  assembler: MACHINE_ANCHORS.assemblerPort,
  ...HYDRAULIC_PORTS,
  hydro: new THREE.Vector3(4.36, 7.34, 0.67),
  pump: MACHINE_ANCHORS.pumpPort,
  turbine: MACHINE_ANCHORS.turbinePort,
  pipe_support: null,
  nexus: null,
  smart_splitter: null,
  lift: null,
  solar: MACHINE_ANCHORS.solarPort,
  battery: MACHINE_ANCHORS.batteryPort,
  drone_port: MACHINE_ANCHORS.dronePortPort,
  power_tower: MACHINE_ANCHORS.towerPort,
  train_station: MACHINE_ANCHORS.stationPort,
  rail_pillar: null,
  ...REFINING_CABLE_PORTS,
  ...MANUFACTURING_CABLE_PORTS,
  ...UTILITY_CABLE_PORTS,
  ...FRONTIER_CABLE_PORTS,
  fusion: new THREE.Vector3(-2.32, 2.45, -1.67),
  annihilator: new THREE.Vector3(-2.32, 2.45, -1.67),
  deep_drill: new THREE.Vector3(-1.91, 2.24, -1.78),
  cryostat: new THREE.Vector3(-1.91, 2.24, -1.78),
  cooling_tower: new THREE.Vector3(-1.91, 2.24, -1.78),
  accelerator: new THREE.Vector3(-1.91, 2.24, -1.78),
  containment: new THREE.Vector3(-1.91, 2.24, -1.78),
  quantum_fab: new THREE.Vector3(-1.91, 2.24, -1.78),
};
let loading: Promise<void> | null = null;
const parts = new Map<string, THREE.BufferGeometry>();

export function loadMachines(): Promise<void> {
  loading ??= Promise.all(
    [
      machinesUrl,
      ...["hydraulics", "storage", "hydro"].map((name) => `/assets/machines/${name}.glb`),
      ...LATE_URLS,
    ].map((u) => new GLTFLoader().loadAsync(u)),
  ).then((all) => {
    for (const gltf of all)
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) parts.set(o.name, o.geometry);
      });
  });
  return loading;
}

export function machineGeometry(name: MachinePart): THREE.BufferGeometry {
  const geo = parts.get(name);
  if (!geo) throw new Error(`machines.glb is missing "${name}" (rebuild with tools/blender/machines/build.py)`);
  return geo;
}

export const machineLodGeometry = (part: MachinePart) => parts.get(`${part}_lod1`);
