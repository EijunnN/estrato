import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset } from "../startup/assets";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const characterUrl = "/assets/character/character.glb";

/**
 * The player character authored in Blender (`tools/blender/character/build.py`):
 * first-person rig pieces (`fp_*`) and third-person body parts (`tp_*`), each in
 * its joint's local frame. Loaded once before joining; then read synchronously.
 */
export const CHARACTER_PARTS = [
  "fp_upper",
  "fp_fore",
  "fp_device",
  "fp_screen",
  "fp_hand",
  "fp_tool",
  "tp_pick",
  "tp_pelvis",
  "tp_torso",
  "tp_head",
  "tp_upperarm",
  "tp_forearm",
  "tp_device",
  "tp_hand",
  "tp_thigh",
  "tp_shin",
  "tp_jetpack",
] as const;
export type CharacterPart = (typeof CHARACTER_PARTS)[number];

let loading: Promise<void> | null = null;
const parts = new Map<string, THREE.BufferGeometry>();

/** Loads the model once. `file` hands over its bytes instead of fetching them (the tests read it from disk). */
export function loadCharacter(file?: ArrayBuffer): Promise<void> {
  const loader = new GLTFLoader();
  loading ??= (file ? loader.parseAsync(file, "") : loader.loadAsync(asset(characterUrl)))
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) parts.set(o.name, o.geometry);
      });
    })
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

/** Geometry of a character part (call after `loadCharacter` resolved). */
export function characterGeometry(name: CharacterPart): THREE.BufferGeometry {
  const geo = parts.get(name);
  if (!geo) throw new Error(`character.glb is missing "${name}" (rebuild with tools/blender/character/build.py)`);
  return geo;
}

/** A part as a mesh; `mirror` flips it to the left side of the body. */
export function characterMesh(name: CharacterPart, material: THREE.Material, mirror = false): THREE.Mesh {
  const mesh = new THREE.Mesh(characterGeometry(name), material);
  if (mirror) mesh.scale.x = -1;
  return mesh;
}
