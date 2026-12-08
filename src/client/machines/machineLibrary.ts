import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import machinesUrl from "../../../assets/machines/machines.glb" with { type: "file" };
import type { MachineType } from "../../shared/data/machines";

/**
 * Machine models authored in Blender (`tools/blender/machines/build.py`). Each
 * machine is a static body plus a few animated parts; the offsets below match
 * the constants in the Blender scripts.
 */
export const MACHINE_PARTS = {
  extractor: ["extractor_base", "extractor_drill", "extractor_head", "extractor_beacon", "extractor_fill"],
  generator: ["generator_body", "generator_flywheel", "generator_fire", "generator_coils"],
  pole: ["pole_body", "pole_lamp"],
} as const satisfies Record<MachineType, readonly string[]>;
export type MachinePart = (typeof MACHINE_PARTS)[MachineType][number];

/** Where animated parts sit / pivot (machine space). */
export const MACHINE_ANCHORS = {
  extractorFillY: 0.55,
  extractorPort: new THREE.Vector3(-0.5, 3.62, 0.35),
  generatorFlywheel: new THREE.Vector3(0.95, 0.78, 0.6),
  generatorPort: new THREE.Vector3(0.95, 1.62, -0.28),
  generatorChimney: new THREE.Vector3(0.3, 3.0, -0.28),
  polePort: new THREE.Vector3(0, 4.92, 0),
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
