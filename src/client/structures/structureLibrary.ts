import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { StructureType } from "../../shared/data/structures";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const structuresUrl = "/assets/structures/structures.glb";

/**
 * Building piece models in structures.glb (tools/blender/structures), at game size: a foundation's slab with its top
 * at y 0, the footing that hangs under a slab on the ground, a ramp from its foot at y 0, a wall from its bottom.
 */
export const STRUCTURE_MESHES = {
  foundation: "structure_foundation",
  footing: "structure_footing",
  ramp: "structure_ramp",
  wall: "structure_wall",
} as const satisfies Record<StructureType | "footing", string>;

export type StructurePart = keyof typeof STRUCTURE_MESHES;

let loading: Promise<void> | null = null;
const geometries = new Map<string, THREE.BufferGeometry>();

export function loadStructures(): Promise<void> {
  loading ??= new GLTFLoader().loadAsync(structuresUrl).then((gltf) => {
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) geometries.set(o.name, o.geometry);
    });
  });
  return loading;
}

/** A piece's model (a stand-in box until structures.glb has loaded). */
export function structureGeometry(part: StructurePart): THREE.BufferGeometry {
  const g = geometries.get(STRUCTURE_MESHES[part]);
  if (g) return g;
  if (part === "wall") return new THREE.BoxGeometry(8, 4, 0.4).translate(0, 2, 0);
  if (part === "footing") return new THREE.BoxGeometry(7.4, 3, 7.4).translate(0, -2.5, 0);
  return new THREE.BoxGeometry(8, 1, 8).translate(0, part === "ramp" ? 0.5 : -0.5, 0);
}
