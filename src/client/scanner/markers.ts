import * as THREE from "three";
import { ITEMS } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { ResourceNodeType } from "../../shared/data/resources";
import { RESOURCE_NODES } from "../../shared/data/resources";
import { drillsOre, richness, seam } from "../../shared/mills/cycles";
import type { WorldGen } from "../../shared/world/worldgen";
export interface Found {
  type: ResourceNodeType;
  root: THREE.Group;
  column: THREE.MeshBasicMaterial;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  label: THREE.Sprite;
  /** Distance on the label (m). */
  shown: number;
  deep: string;
  deepScan: boolean;
  color: string;
  /** Ring radius around the deposit. */
  size: number;
  /** When the sweep reaches it (s after the pulse). */
  at: number;
  x: number;
  z: number;
}

export const columnGeo = new THREE.CylinderGeometry(0.7, 0.7, 70, 12, 1, true).translate(0, 35, 0);
export const ringGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
export const waveGeo = new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2);
export const glow = (color: string, opacity = 0) =>
  new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

export function drillHint(world: WorldGen, type: MachineType, id: number | null) {
  if (id === null || !drillsOre(type)) return "";
  const d = world.deposit(id);
  if (!d) return "";
  const ore = type === "excavator" ? seam(id).item : RESOURCE_NODES[d.type].item;
  return `${ITEMS[ore].name} · ${MACHINES[type].rate * 60 * richness(type, id)}/min · `;
}
