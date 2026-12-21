import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { InstancePool } from "../../render/InstancePool";
import { asset } from "../../startup/assets";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const atlasUrl = "/assets/world/foliage.webp";
const worldUrl = "/assets/world/world.glb";

/**
 * World models authored in Blender (`tools/blender/build.py`): one GLB with every
 * tree, rock, branch pile and ground plant, named `<kind>_<variant>_lod<n>[_<part>]`,
 * plus the shared foliage atlas. Loaded once; pools swap their geometry in when
 * it arrives.
 */

/** Model variants per kind (must match tools/blender). */
export const VARIANTS = {
  broadleaf: 3,
  spire: 2,
  bush: 2,
  rock: 4,
  branches: 2,
  fern: 2,
  tallgrass: 2,
  flowers: 2,
  mushrooms: 2,
  reeds: 2,
  cactus: 2,
  frost_bulb: 2,
  spore_pod: 2,
  arch: 1,
  monolith: 1,
} as const;

export type ModelLibrary = (name: string) => THREE.BufferGeometry;

let library: Promise<ModelLibrary> | null = null;
let atlas: THREE.Texture | null = null;

/** Load (once) and index world.glb by mesh name. */
export function loadModels(): Promise<ModelLibrary> {
  library ??= new GLTFLoader()
    .loadAsync(asset(worldUrl))
    .then((gltf) => {
      const meshes = new Map<string, THREE.BufferGeometry>();
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) meshes.set(o.name, o.geometry);
      });
      return (name: string) => {
        const geo = meshes.get(name);
        if (!geo) throw new Error(`world.glb is missing "${name}" (rebuild with tools/blender/build.py)`);
        return geo;
      };
    })
    .catch((error) => {
      library = null;
      throw error;
    });
  return library;
}

/** Put `name`'s geometry into a pool once the models are loaded (and show it). */
export function bindModel(pool: InstancePool, name: string, onReady?: (geo: THREE.BufferGeometry) => void) {
  loadModels().then(
    (lib) => {
      const geo = lib(name);
      pool.mesh.geometry = geo;
      pool.mesh.visible = true;
      onReady?.(geo);
    },
    (e) => console.error(`Could not load model ${name}:`, e),
  );
}

/** Leaf/flower atlas shared by every foliage material; glTF UVs, so not flipped. */
export function foliageAtlas(): THREE.Texture {
  if (atlas) return atlas;
  atlas = new THREE.TextureLoader().load(asset(atlasUrl));
  atlas.flipY = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
