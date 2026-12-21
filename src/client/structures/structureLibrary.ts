import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isRoof, isWall, type StructureType } from "../../shared/data/structures";
import { asset } from "../startup/assets";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const structuresUrl = "/assets/structures/structures.glb";

/**
 * Building piece models in structures.glb (tools/blender/structures), at game size: a foundation's slab with its top
 * at y 0, the footing that hangs under a slab on the ground, a ramp from its foot at y 0, walls from their bottom (the
 * window wall's glass is a mesh of its own, drawn see-through), a walkway's deck with its top at y 0.
 */
export const STRUCTURE_MESHES = {
  foundation: "structure_foundation",
  footing: "structure_footing",
  ramp: "structure_ramp",
  wall: "structure_wall",
  door_wall: "structure_door_wall",
  window_wall: "structure_window_wall",
  window_glass: "structure_window_glass",
  walkway: "structure_walkway",
  belt_wall: "structure_belt_wall",
  pipe_wall: "structure_pipe_wall",
  roof: "structure_roof",
  skylight_roof: "structure_skylight_roof",
  stairs: "structure_stairs",
  pillar: "structure_pillar",
  grav_foundation: "structure_grav_foundation",
  energy_rail: "structure_energy_rail",
} as const satisfies Record<StructureType | "footing" | "window_glass", string>;

export type StructurePart = keyof typeof STRUCTURE_MESHES;

// Both glass nodes share a single geometry. Blender stores the skylight fit on its node.
export const SKYLIGHT_GLASS = "structure_skylight_glass";
export const skylightFit = new THREE.Matrix4();

let loading: Promise<void> | null = null;
const geometries = new Map<string, THREE.BufferGeometry>();

export function loadStructures(): Promise<void> {
  loading ??= new GLTFLoader()
    .loadAsync(asset(structuresUrl))
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        if (o.name === SKYLIGHT_GLASS) skylightFit.copy(o.matrix);
        else geometries.set(o.name, o.geometry);
      });
    })
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

/** A piece's model (a stand-in box until structures.glb has loaded). */
export function structureGeometry(part: StructurePart): THREE.BufferGeometry {
  const g = geometries.get(STRUCTURE_MESHES[part]);
  if (g) return g;

  if (part === "window_glass") return new THREE.BoxGeometry(5.6, 2.2, 0.06).translate(0, 2.1, 0);
  if (part === "walkway") return new THREE.BoxGeometry(2.5, 0.3, 8).translate(0, -0.15, 0);
  if (part === "footing") return new THREE.BoxGeometry(7.4, 3, 7.4).translate(0, -2.5, 0);
  if (part === "energy_rail") return new THREE.BoxGeometry(8, 1.1, 0.1).translate(0, 0.55, 0);
  if (isWall(part)) return new THREE.BoxGeometry(8, 4, 0.4).translate(0, 2, 0);
  if (isRoof(part)) return new THREE.BoxGeometry(8, 0.5, 8).translate(0, -0.25, 0);
  if (part === "pillar") return new THREE.BoxGeometry(1.2, 4, 1.2).translate(0, 2, 0);
  if (part === "stairs")
    return new THREE.BoxGeometry(3, 0.24, Math.hypot(8, 4)).rotateX(-Math.atan(0.5)).translate(0, 2, 0);
  return new THREE.BoxGeometry(8, 1, 8).translate(0, part === "ramp" ? 0.5 : -0.5, 0);
}

let glass: THREE.MeshStandardMaterial | null = null;
/** Window glass: cyan-tinted, see-through, a little glossy (one for every window). */
export function glassMaterial(): THREE.Material {
  glass ??= new THREE.MeshStandardMaterial({
    ...{ color: 0x7fd8ee, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32 },
    ...{ emissive: 0x0c2a33, depthWrite: false, side: THREE.DoubleSide },
  });
  return glass;
}
