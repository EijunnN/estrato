import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { asset, canPrefetch, split } from "./assets";

const url = (name: string) => `/assets/machines/${name}.glb`;
export const core = ["machines", "gravity", "nexus"].map(url).concat("/assets/horizon/horizon.glb");
export const extra = [
  ...(split ? ["machines-advanced", "gravity-advanced"] : []),
  "assembler",
  "splitter",
  "utility",
  "storage",
  "mills",
  "hydraulics",
  "hydro",
  "grid",
  "petro",
].map(url);
export const parts = new Map<string, THREE.BufferGeometry>();
const pending = new Map<string, Promise<void>>();
export const loaded = new Set<string>();
export function pack(path: string) {
  const current = pending.get(path);
  if (current) return current;
  const work = new GLTFLoader()
    .loadAsync(asset(path))
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) parts.set(o.name, o.geometry);
      });
      loaded.add(path);
    })
    .catch((error) => {
      pending.delete(path);
      throw error;
    });
  pending.set(path, work);
  return work;
}
export async function packs(paths: string[], next = () => {}) {
  await Promise.all(paths.map((path) => pack(path).then(next)));
}
export const complete = () => extra.every((path) => loaded.has(path));
const groups: Record<string, string[]> = JSON.parse(
  globalThis.document?.getElementById?.("model-groups")?.textContent ?? "{}",
);
const retryAt = new Map<string, number>();
export function requestModel(type: string) {
  const path = extra.find((p) => groups[p]?.includes(type));
  if (!path || pending.has(path) || performance.now() < (retryAt.get(path) ?? 0)) return;
  void pack(path).catch(() => retryAt.set(path, performance.now() + 5000));
}
export async function background() {
  if (!canPrefetch()) return;
  // Stagger the optional libraries so decompression and scene traversal leave frames for the player.
  for (const path of extra) {
    if (loaded.has(path)) continue;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await pack(path).catch(() => undefined);
  }
}
