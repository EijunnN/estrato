import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM } from "../../shared/data/machines";
import { STRUCTURE_FOR_ITEM } from "../../shared/data/structures";
import { itemGeometry } from "../items/itemLibrary";
import { MachineView } from "../machines/MachineView";
import { previewReady } from "../machines/machineLibrary";
import { structureGeometry } from "../structures/structureLibrary";

export interface ItemModel {
  object: THREE.Object3D;
  /** Set for machines (so callers can animate them). */
  machine: MachineView | null;
}

/**
 * The 3D model that stands for an item, all in one material: machines from
 * machines.glb, building pieces from structures.glb, everything else from items.glb (the same models that ride the
 * belts). Null if the item has no model or items.glb is not loaded yet.
 */
export function buildItemModel(id: ItemId, material: THREE.Material): ItemModel | null {
  const type = MACHINE_FOR_ITEM[id];
  if (type) {
    if (!previewReady(type)) return null;
    const machine = new MachineView(type, material, material);
    machine.group.traverse((o) => {
      o.frustumCulled = false;
    });
    return { object: machine.group, machine };
  }
  const piece = STRUCTURE_FOR_ITEM[id];
  const geo = piece ? structureGeometry(piece) : itemGeometry(id);
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { object: mesh, machine: null };
}

/** Scale and move `object` so it stands centered on the origin, `size` tall (or wide). */
export function fitModel(object: THREE.Object3D, size: number) {
  const box = new THREE.Box3().setFromObject(object);
  const dims = box.getSize(new THREE.Vector3());
  const s = size / Math.max(dims.y, dims.x * 0.8, dims.z * 0.8, 1e-3);
  const center = box.getCenter(new THREE.Vector3());
  object.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  object.scale.setScalar(s);
}
