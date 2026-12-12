import * as THREE from "three";
import {
  isRoof,
  isUpright,
  pieceHalf,
  pieceTop,
  STRUCTURE,
  type StructureState,
  toLocal,
  toWorld,
} from "../../shared/data/structures";
import type { Heightfield } from "../../shared/rules/beltCurve";
import type { Machines } from "../machines/Machines";
import { structureMaterial } from "../materials/industrialMaterial";
import { nearestRoofs } from "../materials/roofLight";
import { AO_LAYER } from "../render/post/receiveAo";
import type { Colliders } from "../world/physics/Colliders";
import { indexSites, nearestSites } from "../world/terrain/siteMask";
import { pieceColliders } from "./pieceColliders";
import {
  glassMaterial,
  STRUCTURE_MESHES,
  type StructurePart,
  skylightFit,
  structureGeometry,
} from "./structureLibrary";

const { SLAB, FOOTING, FLOOR, GRID } = STRUCTURE;
const PARTS = Object.keys(STRUCTURE_MESHES) as StructurePart[];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

/** A ray's first hit on a piece. */
export interface PieceHit {
  piece: StructureState;
  x: number;
  y: number;
  z: number;
}

/**
 * Every foundation, ramp and wall in the world (server state), drawn with one instanced mesh per model (a few draw
 * calls for hundreds of pieces), with box colliders players walk on: floors are stood on right up to their edges, so
 * pieces laid side by side join without a seam, and ramps slope. Footings show only under slabs near the ground.
 */
export class Structures {
  readonly group = new THREE.Group();
  readonly all = new Map<number, StructureState>();
  private readonly meshes = new Map<StructurePart, THREE.InstancedMesh>();
  private dirty = false;
  private siteX = Infinity;
  private siteZ = Infinity;
  private siteY = Infinity;
  private revision = -1;

  constructor(
    private readonly ground: Heightfield,
    private readonly colliders: Colliders,
    private readonly machines: Machines,
  ) {}

  list(): StructureState[] {
    return [...this.all.values()];
  }

  set(list: StructureState[]) {
    for (const s of list) {
      this.colliders.removeOwner(`structure:${s.id}`);
      this.all.set(s.id, s);
      for (const c of pieceColliders(s, this.footed(s))) this.colliders.add(c, `structure:${s.id}`);
    }
    this.changed();
  }

  remove(id: number) {
    this.colliders.removeOwner(`structure:${id}`);
    this.all.delete(id);
    this.changed();
  }

  /** True if a slab's footings would reach the ground under it (not for upper floors or deep water). */
  footed(s: StructureState): boolean {
    if (s.type !== "foundation") return false;
    let hi = Number.NEGATIVE_INFINITY;
    for (const [lx, lz] of [
      [0, 0],
      [-3.5, -3.5],
      [3.5, -3.5],
      [-3.5, 3.5],
      [3.5, 3.5],
    ] as const) {
      const [x, z] = toWorld(s, lx, lz);
      hi = Math.max(hi, this.ground.height(x, z));
    }
    return hi > s.y - SLAB - FOOTING;
  }

  /** The first piece along a ray (from `o`, unit `d`) within `reach`, stopping at the ground. */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): PieceHit | null {
    const near = this.list().filter((s) => Math.hypot(s.x - o.x, s.z - o.z) < reach + GRID);
    if (!near.length) return null;
    for (let t = 0.3; t <= reach; t += 0.1) {
      const x = o.x + d.x * t;
      const y = o.y + d.y * t;
      const z = o.z + d.z * t;
      for (const s of near) {
        if (isUpright(s.type)) {
          const [lx, lz] = toLocal(s, x, z);
          const [hx, hz] = pieceHalf(s.type);
          if (Math.abs(lx) <= hx && Math.abs(lz) <= hz + 0.05 && y >= s.y && y <= s.y + FLOOR)
            return { piece: s, x, y, z };
          continue;
        }
        const top = pieceTop(s, x, z);
        const depth = isRoof(s.type) ? STRUCTURE.ROOF : s.type === "stairs" ? STRUCTURE.STAIR_DECK : SLAB;
        if (top !== null && y <= top + 0.02 && y >= top - depth) return { piece: s, x, y: top, z };
      }
      if (y < this.ground.height(x, z)) return null;
    }
    return null;
  }

  /** Rebuild the instances after a change (once a frame at most); keep the grass off the floors near `eye`. */
  update(eye: { x: number; z: number; y?: number }) {
    if (
      this.dirty ||
      this.revision !== this.machines.siteRevision ||
      Math.abs((eye.y ?? 0) - this.siteY) >= 2 ||
      (eye.x - this.siteX) ** 2 + (eye.z - this.siteZ) ** 2 >= 4
    ) {
      if (this.dirty || this.revision !== this.machines.siteRevision)
        indexSites(this.machines.footprints(), this.all.values());
      nearestSites(this.ground, this.machines.footprints(), this.all.values(), eye.x, eye.z);
      this.revision = this.machines.siteRevision;
      nearestRoofs(this.all.values(), eye);
      this.siteY = eye.y ?? 0;
      this.siteX = eye.x;
      this.siteZ = eye.z;
    }
    if (!this.dirty) return;
    this.dirty = false;
    const counts = new Map<StructurePart, number>();
    const put = (part: StructurePart, s: StructureState) => {
      const n = counts.get(part) ?? 0;
      const mesh = this.mesh(part, n + 1);
      _p.set(s.x, s.y, s.z);
      _q.setFromAxisAngle(UP, s.rot);
      _m.compose(_p, _q, _s);
      if (part === "window_glass" && s.type === "skylight_roof") _m.multiply(skylightFit);
      mesh.setMatrixAt(n, _m);
      counts.set(part, n + 1);
    };
    for (const s of this.all.values()) {
      put(s.type, s);
      if (this.footed(s)) put("footing", s);
      if (s.type === "window_wall" || s.type === "skylight_roof") put("window_glass", s);
    }
    for (const part of PARTS) {
      const mesh = this.meshes.get(part);
      if (!mesh) continue;
      mesh.count = counts.get(part) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  private changed() {
    this.dirty = true;
    this.machines.floors = this.list();
  }

  /** The instanced mesh for a model, grown (doubled, keeping what is written) when it needs more room. */
  private mesh(part: StructurePart, need: number): THREE.InstancedMesh {
    const old = this.meshes.get(part);
    if (old && old.instanceMatrix.count >= need) return old;
    const size = Math.max(16, (old?.instanceMatrix.count ?? 8) * 2, need);
    const see = part === "window_glass";
    const mesh = new THREE.InstancedMesh(structureGeometry(part), see ? glassMaterial() : structureMaterial(), size);
    mesh.castShadow = !see;
    if (!see) mesh.layers.enable(AO_LAYER);
    mesh.renderOrder = see ? 2 : 0;
    mesh.receiveShadow = true;
    if (old) {
      for (let i = 0; i < need - 1; i++) {
        old.getMatrixAt(i, _m); // the instances already written this pass
        mesh.setMatrixAt(i, _m);
      }
      this.group.remove(old);
      old.dispose();
    }
    this.meshes.set(part, mesh);
    this.group.add(mesh);
    return mesh;
  }
}
