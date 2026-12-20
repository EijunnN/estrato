import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import type { BeltItem } from "../../shared/net/protocol";
import { type BeltPath, pointAt } from "../../shared/rules/beltCurve";
import { BELT } from "../../shared/rules/belts";
import { itemGeometry, itemMaterial } from "../items/itemLibrary";
import { BAND_DROP } from "./beltGeometry";

/** Anything without a model of its own (machine kits) rides as a crate tinted with its color. */
const CRATE = new THREE.BoxGeometry(0.26, 0.2, 0.26).translate(0, 0.1, 0);

/** An item as drawn: where it is shown (`d`) and where it should be (`target`, from the server, moved on locally). */
interface Shown {
  id: number;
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
/** Items floating in a conduit bob this much (m) and this fast (rad/s), each out of step with the next. */
const BOB = { M: 0.04, RATE: 2.4 };
/** How much faster than the belt a lagging item may catch up. */
const CATCH_UP = 1.3;
/** An item shown this far (m) ahead of the server jumps back; nearer, it waits for the server to catch up. */
const SNAP = 1;

/**
 * Items riding belts: one instanced mesh per kind of item, with its model from
 * items.glb (in the shared item material) or a tinted crate. Each item is
 * followed by its id. Between server updates it keeps moving at belt speed and
 * catches up where it lags the server; where it is ahead it waits (it never
 * slides backwards unless more than SNAP off), and it stops short of the one
 * ahead, so a jam looks like a jam, not a pile-up.
 */
export class BeltItems {
  readonly group = new THREE.Group();
  private readonly shown = new Map<number, Shown[]>();
  private readonly meshes = new Map<ItemId, THREE.InstancedMesh>();
  private readonly crate = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.25 });
  private time = 0;

  /** A belt's items from the server (head first): keep each one already shown (same id) where it is, add the new ones. */
  sync(belt: number, items: BeltItem[], length = 0) {
    const prev = new Map((this.shown.get(belt) ?? []).map((s) => [s.id, s]));
    // Snapshots arrive in batches. Start the newest isolated arrival at the mouth
    // when it can catch up before the exit. Never rewind a loaded belt or a dense batch.
    const tail = items.at(-1);
    const before = items.at(-2);
    const entering =
      this.shown.has(belt) &&
      tail &&
      tail.d <= Math.min(BELT.ITEM_SPACING, length * 0.18) &&
      (!before || before.d - tail.d > BELT.ITEM_SPACING + 0.01);
    const next = items.map((it): Shown => {
      const same = prev.get(it.id);
      if (!same) return { id: it.id, item: it.item, d: entering && it === tail ? 0 : it.d, target: it.d };
      same.target = it.d;
      return same;
    });
    this.shown.set(belt, next);
  }

  distance(belt: number, id: number) {
    return this.shown.get(belt)?.find((s) => s.id === id)?.d;
  }

  /** Where each item of a belt is shown (id → meters along it). */
  positions(belt: number): Map<number, number> {
    return new Map((this.shown.get(belt) ?? []).map((s) => [s.id, s.d]));
  }

  drop(belt: number) {
    this.shown.delete(belt);
  }

  /**
   * Move items along and draw them; `belts` maps a belt id to its path, its length on the server, its speed and
   * how high over it the items float (`lift`, m: a conduit's; they bob there).
   */
  update(
    dt: number,
    belts: (id: number) => { path: BeltPath; length: number; speed: number; lift?: number } | undefined,
  ) {
    const counts = new Map<ItemId, number>();
    this.time += dt;
    for (const [id, list] of this.shown) {
      const b = belts(id);
      if (!b) continue;
      let limit = b.length;
      let ahead = Number.POSITIVE_INFINITY;
      for (const s of list) {
        s.target = Math.min(s.target + b.speed * dt, limit);
        // Ride at belt speed (a little faster to catch up) up to the target. Ahead of it: wait, never
        // slide back (unless far off, then jump). Short of the one ahead: stop there, again never back.
        const was = s.d;
        if (s.d < s.target) s.d = Math.min(s.d + b.speed * CATCH_UP * dt, s.target);
        else if (s.d - s.target > SNAP) s.d = s.target;
        const room = Math.min(ahead - BELT.ITEM_SPACING * 0.95, b.length);
        if (s.d > room) s.d = s.d < was ? room : Math.max(room, was); // (after a jump back, keep the gap)
        limit = s.target - BELT.ITEM_SPACING;
        ahead = s.d;
        const lift = b.lift ? b.lift + Math.sin(this.time * BOB.RATE + s.id * 1.9) * BOB.M : 0;
        this.draw(s, b.path, (s.d / Math.max(1e-6, b.length)) * b.path.length, counts, lift);
      }
    }
    for (const [item, mesh] of this.meshes) {
      mesh.count = counts.get(item) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private draw(s: Shown, path: BeltPath, along: number, counts: Map<ItemId, number>, lift: number) {
    const n = counts.get(s.item) ?? 0;
    const mesh = this.mesh(s.item, n + 1);
    pointAt(path, along, _p, _t);
    // The belt's own frame (as beltGeometry builds it): forward along it, side level, up off the band,
    // so items keep upright and square to the belt whichever way it runs and slopes.
    _dir.set(_t.x, _t.y, _t.z).normalize();
    _side.set(_dir.z, 0, -_dir.x).normalize();
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
    _up.crossVectors(_dir, _side);
    // Every model stands on its bottom center: it sits right on the band (or floats `lift` over a conduit's rail).
    _m.makeBasis(_side, _up, _dir);
    _m.setPosition(_p.x + _up.x * lift, _p.y - BAND_DROP + _up.y * lift, _p.z + _up.z * lift);
    mesh.setMatrixAt(n, _m);
    counts.set(s.item, n + 1);
  }

  /** The instanced mesh for an item, grown (doubled) when it needs more room. */
  private mesh(item: ItemId, need: number): THREE.InstancedMesh {
    const old = this.meshes.get(item);
    if (old && old.instanceMatrix.count >= need) return old;
    const size = Math.max(32, (old?.instanceMatrix.count ?? 16) * 2, need);
    const model = itemGeometry(item);
    const mesh = new THREE.InstancedMesh(model ?? CRATE, model ? itemMaterial() : this.crate, size);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    if (!model) for (let i = 0; i < size; i++) mesh.setColorAt(i, _c.set(ITEMS[item].color));
    if (old) {
      for (let i = 0; i < need - 1; i++) {
        // the instances already written this frame
        old.getMatrixAt(i, _m);
        mesh.setMatrixAt(i, _m);
      }
      this.group.remove(old);
      old.dispose();
    }
    this.meshes.set(item, mesh);
    this.group.add(mesh);
    return mesh;
  }
}
