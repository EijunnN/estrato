import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import machinesUrl from "../../../assets/machines/machines.glb" with { type: "file" };
import type { MachineType } from "../../shared/data/machines";

/**
 * Machine models authored in Blender (`tools/blender/machines/build.py`). Each
 * machine is a static body plus a few animated parts and (not poles) a status
 * display, `*_screen`, with UVs for MachineScreen's canvas; the offsets below
 * match the constants in the Blender scripts.
 */
export const MACHINE_PARTS = {
  extractor: [
    "extractor_base",
    "extractor_drill",
    "extractor_head",
    "extractor_beacon",
    "extractor_fill",
    "extractor_screen",
  ],
  generator: ["generator_body", "generator_flywheel", "generator_fire", "generator_coils", "generator_screen"],
  pole: ["pole_body", "pole_lamp"],
  smelter: ["smelter_body", "smelter_core", "smelter_fan", "smelter_lamp", "smelter_screen"],
  storage: ["storage_body", "storage_fill", "storage_screen"],
  support: ["support_body"],
} as const satisfies Record<MachineType, readonly string[]>;
export type MachinePart = (typeof MACHINE_PARTS)[MachineType][number];
/** The built-in display meshes (textured by MachineScreen). */
export const isScreen = (part: MachinePart) => part.endsWith("_screen");

/**
 * Each machine is authored at design size in Blender and exported this much
 * larger (SCALE in its script): the anchors below are design positions times it.
 */
const SCALE: Record<MachineType, readonly [number, number, number]> = {
  extractor: [1.5, 1.8, 1.5],
  generator: [1.65, 1.65, 1.65],
  pole: [1.45, 1.45, 1.45],
  smelter: [1.65, 1.65, 1.65],
  storage: [1.65, 1.65, 1.65],
  support: [1, 1, 1],
};
const at = (type: MachineType, x: number, y: number, z: number) => {
  const [sx, sy, sz] = SCALE[type];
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
};

let loading: Promise<void> | null = null;
const parts = new Map<string, THREE.BufferGeometry>();

export function loadMachines(): Promise<void> {
  loading ??= new GLTFLoader().loadAsync(machinesUrl).then((gltf) => {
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
