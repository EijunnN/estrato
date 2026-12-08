import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import type { BeltItem } from "../../shared/net/protocol";
import { type BeltPath, pointAt } from "../../shared/rules/beltCurve";
import { BELT } from "../../shared/rules/belts";
import { BAND_DROP } from "./beltGeometry";

type Shape = "ore" | "ingot" | "log" | "crate";
/** Each shape: its geometry (lying along +Z, the way of travel) and how high its center sits over the band. */
const SHAPES: Record<Shape, { geo: THREE.BufferGeometry; lift: number }> = {
  ore: { geo: new THREE.IcosahedronGeometry(0.15, 0), lift: 0.12 },
  ingot: { geo: new THREE.BoxGeometry(0.16, 0.1, 0.3), lift: 0.05 },
  log: { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8).rotateZ(Math.PI / 2), lift: 0.08 },
  crate: { geo: new THREE.BoxGeometry(0.26, 0.2, 0.26), lift: 0.1 },
};
const shapeOf = (id: ItemId): Shape =>
  id === "ferrite_ore"
    ? "ore"
    : id === "ferrite_ingot"
      ? "ingot"
      : id === "logs" || id === "branches"
        ? "log"
        : "crate";

/** An item as drawn: where it is shown (`d`) and where it should be (`target`, from the server, moved on locally). */
interface Shown {
  item: ItemId;
  d: number;
  target: number;
}

const _p = { x: 0, y: 0, z: 0 };
const _t = { x: 0, y: 0, z: 1 };
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();
/** How much faster than the belt a lagging item may catch up. */
const CATCH_UP = 1.3;

/**
 * Items riding belts, a few instanced meshes for all of them (one per shape,
 * tinted per item). Between server updates every item keeps moving at belt
 * speed and eases toward where the server says it is, never closer than the
 * item spacing to the one ahead, so a jam looks like a jam, not a pile-up.
 */
export class BeltItems {
  readonly group = new THREE.Group();
  private readonly shown = new Map<number, Shown[]>();
  private readonly meshes = new Map<Shape, THREE.InstancedMesh>();
  private readonly material = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.25 });

  /** A belt's items from the server (head first): keep each one already shown where it is, add the new ones. */
  sync(belt: number, items: BeltItem[]) {
    const prev = this.shown.get(belt) ?? [];
    const next: Shown[] = [];
    let j = 0;
    for (const it of items) {
      let k = j;
      while (k < prev.length && !(prev[k]?.item === it.item && Math.abs((prev[k]?.target ?? 0) - it.d) < 1.2)) k++;
      const same = prev[k];
      if (same) {
        same.target = it.d;
        next.push(same);
        j = k + 1;
      } else next.push({ item: it.item, d: it.d, target: it.d });
    }
    this.shown.set(belt, next);
  }

  drop(belt: number) {
    this.shown.delete(belt);
  }

  /** Move items along and draw them; `belts` maps a belt id to its path and its length on the server. */
  update(dt: number, belts: (id: number) => { path: BeltPath; length: number } | undefined) {
    const counts = new Map<Shape, number>();
    for (const [id, list] of this.shown) {
      const b = belts(id);
      if (!b) continue;
      let limit = b.length;
      let ahead = Number.POSITIVE_INFINITY;
      for (const s of list) {
        s.target = Math.min(s.target + BELT.SPEED * dt, limit);
        // Ride at belt speed (a little faster to catch up) up to the target; ease back if past it.
        if (s.d < s.target) s.d = Math.min(s.d + BELT.SPEED * CATCH_UP * dt, s.target);
        else s.d += (s.target - s.d) * Math.min(1, dt * 4);
        s.d = Math.min(s.d, ahead - BELT.ITEM_SPACING * 0.95, b.length);
        limit = s.target - BELT.ITEM_SPACING;
        ahead = s.d;
        this.draw(s, b.path, (s.d / Math.max(1e-6, b.length)) * b.path.length, counts);
      }
    }
    for (const [shape, mesh] of this.meshes) {
      mesh.count = counts.get(shape) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private draw(s: Shown, path: BeltPath, along: number, counts: Map<Shape, number>) {
    const shape = shapeOf(s.item);
    const n = counts.get(shape) ?? 0;
    const mesh = this.mesh(shape, n + 1);
    pointAt(path, along, _p, _t);
    // The belt's own frame (as beltGeometry builds it): forward along it, side level, up off the band,
    // so items keep upright and square to the belt whichever way it runs and slopes.
    _dir.set(_t.x, _t.y, _t.z).normalize();
    _side.set(_dir.z, 0, -_dir.x).normalize();
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
    _up.crossVectors(_dir, _side);
    const lift = SHAPES[shape].lift;
    _m.makeBasis(_side, _up, _dir).setPosition(
      _p.x + _up.x * lift,
      _p.y - BAND_DROP + _up.y * lift,
      _p.z + _up.z * lift,
    );
    mesh.setMatrixAt(n, _m);
    mesh.setColorAt(n, _c.set(ITEMS[s.item].color));
    counts.set(shape, n + 1);
  }

  /** The instanced mesh for a shape, grown (doubled) when it needs more room. */
  private mesh(shape: Shape, need: number): THREE.InstancedMesh {
    const old = this.meshes.get(shape);
    if (old && old.instanceMatrix.count >= need) return old;
    const size = Math.max(64, (old?.instanceMatrix.count ?? 32) * 2, need);
    const mesh = new THREE.InstancedMesh(SHAPES[shape].geo, this.material, size);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    if (old) {
      for (let i = 0; i < need - 1; i++) {
        // the instances already written this frame
        old.getMatrixAt(i, _m);
        mesh.setMatrixAt(i, _m);
        if (old.instanceColor) old.getColorAt(i, _c);
        mesh.setColorAt(i, _c);
      }
      this.group.remove(old);
      old.dispose();
    }
    this.meshes.set(shape, mesh);
    this.group.add(mesh);
    return mesh;
  }
}
