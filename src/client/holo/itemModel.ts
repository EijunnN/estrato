import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM } from "../../shared/data/machines";
import { MachineView } from "../machines/MachineView";
import type { ModelLibrary } from "../world/models/modelLibrary";

const WORLD_MODEL: Partial<Record<ItemId, string>> = { ferrite_ore: "rock_1_lod0", branches: "branches_0_lod0" };

export interface ItemModel {
  object: THREE.Object3D;
  /** Set for machines (so callers can animate them). */
  machine: MachineView | null;
}

/**
 * The 3D model that stands for an item, all in one material: machines from
 * machines.glb, ferrite as a boulder and branches as a pile from world.glb, logs
 * as a small stack, ingots as a cast stack, cable as a reel and belt as a roll. Null if the world models are not loaded yet.
 */
export function buildItemModel(id: ItemId, material: THREE.Material, library: ModelLibrary | null): ItemModel | null {
  const type = MACHINE_FOR_ITEM[id];
  if (type) {
    const machine = new MachineView(type, material, material);
    machine.group.traverse((o) => {
      o.frustumCulled = false;
    });
    return { object: machine.group, machine };
  }
  if (id === "logs") return { object: logStack(material), machine: null };
  if (id === "cable") return { object: cableReel(material), machine: null };
  if (id === "belt") return { object: beltRoll(material), machine: null };
  if (id === "ferrite_ingot") return { object: ingotStack(material), machine: null };
  const name = WORLD_MODEL[id];
  if (!name || !library) return null;
  const mesh = new THREE.Mesh(library(name), material);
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

/** A reel of cable: two flanges with turns of wire wound between them. */
function cableReel(material: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, y: number) => {
    const m = new THREE.Mesh(geo, material);
    m.position.y = y;
    m.frustumCulled = false;
    g.add(m);
  };
  const flange = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 28);
  add(flange, 0.025);
  add(flange, 0.575);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 16), 0.3);
  const turn = new THREE.TorusGeometry(0.34, 0.045, 8, 28);
  turn.rotateX(Math.PI / 2);
  for (let i = 0; i < 5; i++) add(turn, 0.1 + i * 0.095);
  return g;
}

/** A roll of conveyor belt lying on its side, its loose end run out flat with ribs across it. */
function beltRoll(material: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    g.add(m);
  };
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 24).rotateX(Math.PI / 2), -0.2, 0.34, 0);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.54, 12).rotateX(Math.PI / 2), -0.2, 0.34, 0);
  add(new THREE.BoxGeometry(0.75, 0.04, 0.5), 0.5, 0.02, 0);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.05, 0.035, 0.5), 0.24 + i * 0.18, 0.055, 0);
  return g;
}

/** Cast ingots stacked crosswise: two at the bottom, one on top. */
function ingotStack(material: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  // A trapezoid bar: a 4-sided frustum turned so its flat faces are top and bottom.
  const geo = new THREE.CylinderGeometry(0.18, 0.25, 0.16, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(2.6, 1, 1);
  const spots: Array<[number, number, number, number]> = [
    [0, 0.08, -0.2, 0],
    [0, 0.08, 0.2, 0],
    [0, 0.24, 0, Math.PI / 2],
  ];
  for (const [x, y, z, yaw] of spots) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}

/** A small stack of cut logs (logs only exist as loot, there is no world model). */
function logStack(material: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.16, 0.16, 1.2, 14);
  geo.rotateZ(Math.PI / 2);
  const spots: Array<[number, number, number]> = [
    [0, 0.16, -0.17],
    [0.05, 0.16, 0.17],
    [-0.03, 0.44, 0],
  ];
  for (const [x, y, z] of spots) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}
