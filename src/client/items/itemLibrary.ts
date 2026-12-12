import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { ItemId } from "../../shared/data/items";
import { createSuitMaterial } from "../character/suitMaterial";

/** Served by the game server (server/http/assets.ts: gzipped, revalidated by ETag). */
const itemsUrl = "/assets/items/items.glb";

/**
 * Items with their own model in items.glb (tools/blender/items): at game size,
 * origin at the bottom center, long side along +Z. Machine kits show the
 * machine's own model instead.
 */
export const ITEM_MESHES = {
  ferrite_ore: "item_ferrite_ore",
  coal: "item_coal",
  ferrite_ingot: "item_ferrite_ingot",
  logs: "item_logs",
  branches: "item_branches",
  cable: "item_cable",
  belt: "item_belt",
  belt2: "item_belt2",
  copper_ore: "item_copper_ore",
  copper_ingot: "item_copper_ingot",
  steel_beam: "item_steel_beam",
  circuit: "item_circuit",
  pipe: "item_pipe",
  titanium_ore: "item_titanium_ore",
  titanium_ingot: "item_titanium_ingot",
  respirator: "item_respirator",
  power_cell: "item_power_cell",
  jetpack: "item_jetpack",
  drone: "item_drone",
  rail: "item_rail",
  rover: "item_rover",
  train: "item_train",
  uranium_ore: "item_uranium_ore",
  polymer: "item_polymer",
  fuel_rod: "item_fuel_rod",
  heavy_frame: "item_heavy_frame",
  quantum_cpu: "item_quantum_cpu",
  orbital_module: "item_orbital_module",
  propulsion_core: "item_propulsion_core",
  zipline: "item_zipline",
  overclock_core: "item_overclock_core",
  nuclear_waste: "item_nuclear_waste",
  plutonium_rod: "item_plutonium_rod",
  slag: "item_slag",
  constructor_bot: "item_constructor_bot",
} as const satisfies Partial<Record<ItemId, string>>;

const NAMES: Partial<Record<ItemId, string>> = ITEM_MESHES;
let loading: Promise<void> | null = null;
const geometries = new Map<string, THREE.BufferGeometry>();
let material: THREE.MeshStandardMaterial | null = null;

export function loadItems(): Promise<void> {
  loading ??= new GLTFLoader().loadAsync(itemsUrl).then((gltf) => {
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) geometries.set(o.name, o.geometry);
    });
  });
  return loading;
}

/** An item's model, or null if it has none (machine kits) or items.glb is not loaded yet. */
export function itemGeometry(id: ItemId): THREE.BufferGeometry | null {
  const name = NAMES[id];
  return name ? (geometries.get(name) ?? null) : null;
}

/** The one material for every item model: baked vertex colors, roughness, metalness and glow (as machines). */
export function itemMaterial(): THREE.MeshStandardMaterial {
  material ??= createSuitMaterial(0, false);
  return material;
}
