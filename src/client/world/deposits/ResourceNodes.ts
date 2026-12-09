import * as THREE from "three";
import type { ResourceNodeType } from "../../../shared/data/resources";
import type { ResourceNodeSpawn } from "../../../shared/world/worldgen";
import type { Colliders } from "../physics/Colliders";
import { ResourceNodeView } from "./DepositView";
import { createDepositCrystals, createDepositGeometry } from "./depositGeometry";

export { ResourceNodeView } from "./DepositView";

export interface NodeHit {
  node: ResourceNodeView;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

/** Streamed resource deposits: rendering, walkable platforms and ray picking. */
export class ResourceNodes {
  readonly group = new THREE.Group();
  readonly views = new Map<number, ResourceNodeView>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmp = new THREE.Vector3();
  private readonly hits: THREE.Intersection[] = [];
  private readonly crusts: THREE.BufferGeometry[];
  private readonly crystals: Record<ResourceNodeType, THREE.BufferGeometry[]>;
  /** Server-reported amounts for deposits that aren't full (sparse). */
  readonly amounts = new Map<number, number>();
  /** Deposits with an extractor on them. */
  private readonly occupied = new Set<number>();

  constructor(private readonly colliders: Colliders) {
    // A handful of shape variants shared across deposits (keeps memory & build time low).
    const variants = 4;
    this.crusts = Array.from({ length: variants }, (_, i) => createDepositGeometry(9001 + i * 31));
    this.crystals = {
      ferrite: this.crusts.map((c, i) => createDepositCrystals(4242 + i * 17, c)),
      coal: this.crusts.map((c, i) => createDepositCrystals(5151 + i * 13, c, "coal")),
      copper: this.crusts.map((c, i) => createDepositCrystals(6262 + i * 19, c, "copper")),
      titanium: this.crusts.map((c, i) => createDepositCrystals(7373 + i * 23, c, "titanium")),
      uranium: this.crusts.map((c, i) => createDepositCrystals(8484 + i * 29, c, "uranium")),
    };
  }

  /** Make the set of live views match `spawns` (deposits near the player). */
  sync(spawns: ResourceNodeSpawn[]) {
    const keep = new Set<number>();
    for (const s of spawns) {
      keep.add(s.id);
      if (this.views.has(s.id)) continue;
      const v = s.variant % this.crusts.length;
      const view = new ResourceNodeView(s, this.crusts[v]!, this.crystals[s.type][v]!);
      view.amount = this.amounts.get(s.id) ?? view.capacity;
      view.uniforms.uFill.value = view.fill;
      view.setOccupied(this.occupied.has(s.id));
      this.views.set(s.id, view);
      this.group.add(view.group);
      // Walkable: a low platform the controller steps onto.
      this.colliders.add({ x: s.x, z: s.z, radius: view.radius * 0.9, bottom: s.y - 2, top: s.y + 0.1 }, `dep:${s.id}`);
    }
    for (const [id, view] of this.views) {
      if (keep.has(id)) continue;
      this.group.remove(view.group);
      view.dispose();
      this.colliders.removeOwner(`dep:${id}`);
      this.views.delete(id);
    }
  }

  setOccupied(id: number, on: boolean) {
    if (on) this.occupied.add(id);
    else this.occupied.delete(id);
    this.views.get(id)?.setOccupied(on);
  }

  setAmount(id: number, amount: number) {
    this.amounts.set(id, amount);
    const v = this.views.get(id);
    if (v) {
      v.amount = amount;
      if (amount >= v.capacity) this.amounts.delete(id);
    }
  }

  /** Nearest deposits to a point, as vec4(x, z, radius, y) for shaders. */
  nearest(x: number, z: number, out: THREE.Vector4[]) {
    const list = [...this.views.values()]
      .map((v) => ({ v, d: Math.hypot(v.spawn.x - x, v.spawn.z - z) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < out.length; i++) {
      const e = list[i];
      if (e) out[i]!.set(e.v.spawn.x, e.v.spawn.z, e.v.radius, e.v.spawn.y);
      else out[i]!.set(1e6, 1e6, 0, 0);
    }
  }

  /** Ray pick against deposits within maxDist. */
  pick(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): NodeHit | null {
    this.raycaster.set(origin, dir);
    this.raycaster.far = maxDist;
    let best: NodeHit | null = null;
    for (const v of this.views.values()) {
      if (v.center(this.tmp).distanceTo(origin) > maxDist + v.radius + 1) continue;
      this.hits.length = 0;
      this.raycaster.intersectObjects(v.pickMeshes, false, this.hits);
      const h = this.hits[0];
      if (h && (!best || h.distance < best.distance)) {
        best = {
          node: v,
          point: h.point.clone(),
          normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate(),
          distance: h.distance,
        };
      }
    }
    return best;
  }

  update(dt: number, time: number, camPos: THREE.Vector3) {
    for (const v of this.views.values()) {
      if (v.group.position.distanceToSquared(camPos) < 150 * 150) v.update(dt, time);
    }
  }
}
