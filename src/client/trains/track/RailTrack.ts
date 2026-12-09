import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import type { MachineState } from "../../../shared/net/protocol";
import type { Heightfield, Vec3 } from "../../../shared/rules/beltCurve";
import { machineGroundY } from "../../../shared/rules/placement";
import { type RailPath, railEnd, railPath } from "../../../shared/trains/railCurve";
import type { RailState } from "../../../shared/trains/rails";
import { createSuitMaterial } from "../../character/suitMaterial";
import { machineGeometry } from "../../machines/machineLibrary";
import { sleepers, trackGeometry } from "./railGeometry";

interface Laid {
  state: RailState;
  path: RailPath;
  group: THREE.Group;
}

/** Most pillar legs drawn (one instanced mesh). */
const LEGS = 512;
const _c = new THREE.Vector3();
const _o = new THREE.Object3D();

/**
 * The railway's track in the world (server state): each rail drawn along the curve the server measured (shared
 * railPath), steel rails on concrete sleepers on a girder; and every pillar's leg, stretched down to the ground or the
 * seabed. A rail waits to be drawn until both its ends are placed. `version` changes whenever the track does.
 */
export class RailTrack {
  readonly group = new THREE.Group();
  readonly laid = new Map<number, Laid>();
  version = 0;
  private readonly waiting = new Map<number, RailState>();
  private readonly steel = new THREE.MeshStandardMaterial({ color: "#b9c0c8", roughness: 0.3, metalness: 0.85 });
  private readonly girder = new THREE.MeshStandardMaterial({ color: "#3b424b", roughness: 0.6, metalness: 0.55 });
  private readonly concrete = new THREE.MeshStandardMaterial({ color: "#8f8b82", roughness: 0.92 });
  private readonly legs: THREE.InstancedMesh;
  private legsIn = 0;

  constructor(
    private readonly world: Heightfield,
    private readonly ground: Heightfield,
    private readonly machine: (id: number) => MachineState | undefined,
    private readonly pillars: () => Iterable<MachineState>,
  ) {
    this.legs = new THREE.InstancedMesh(machineGeometry("rail_pillar_leg"), createSuitMaterial(0, false), LEGS);
    this.legs.count = 0;
    this.legs.castShadow = this.legs.receiveShadow = true;
    this.legs.frustumCulled = false;
    this.group.add(this.legs);
  }

  /** Every rail, as the rules see them. */
  *states(): Iterable<RailState> {
    for (const r of this.laid.values()) yield r.state;
    yield* this.waiting.values();
  }

  /** A rail's curve from its `a` end (the one drawn, or worked out if it is not drawn yet). */
  path(r: RailState): RailPath {
    const laid = this.laid.get(r.id);
    if (laid) return laid.path;
    const a = this.machine(r.a);
    const b = this.machine(r.b);
    if (!a || !b) return { points: [], tangents: [], dist: [], length: 0, slope: 0, radius: 0 };
    return railPath(railEnd(a, r.aPort, this.world), railEnd(b, r.bPort, this.world), this.world);
  }

  set(list: RailState[]) {
    for (const s of list) if (!this.laid.has(s.id)) this.waiting.set(s.id, s);
    this.hangWaiting();
  }

  remove(ids: number[]) {
    for (const id of ids) {
      const r = this.laid.get(id);
      if (r) {
        this.group.remove(r.group);
        for (const o of r.group.children) if (o instanceof THREE.Mesh) o.geometry.dispose();
        (r.group.children[1] as THREE.InstancedMesh | undefined)?.dispose();
      }
      this.laid.delete(id);
      this.waiting.delete(id);
    }
    this.version++;
  }

  /** The map's lines: each drawn rail's points (every 4 m or so). */
  *lines(): Iterable<Vec3[]> {
    for (const r of this.laid.values()) yield r.path.points.filter((_, i, a) => i % 8 === 0 || i === a.length - 1);
  }

  update(dt: number) {
    this.hangWaiting();
    this.legsIn -= dt;
    if (this.legsIn <= 0) this.standLegs();
  }

  /** The rail passing within 1.6 m of the ray, nearest along it (up to `reach`). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): RailState | null {
    let best: RailState | null = null;
    let bestT = reach;
    for (const r of this.laid.values()) {
      for (let i = 0; i < r.path.points.length; i += 2) {
        const q = r.path.points[i] as Vec3;
        const t = (q.x - o.x) * d.x + (q.y - o.y) * d.y + (q.z - o.z) * d.z;
        if (t < 0 || t > bestT) continue;
        _c.copy(o).addScaledVector(d, t);
        if (Math.hypot(q.x - _c.x, q.y - 0.3 - _c.y, q.z - _c.z) < 1.6) {
          bestT = t;
          best = r.state;
        }
      }
    }
    return best;
  }

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      if (!this.machine(s.a) || !this.machine(s.b)) continue;
      const path = this.path(s);
      if (path.points.length < 2) continue;
      const group = new THREE.Group();
      const body = new THREE.Mesh(trackGeometry(path), [this.steel, this.girder]);
      body.castShadow = body.receiveShadow = true;
      const ties = sleepers(path, this.concrete);
      ties.receiveShadow = true;
      group.add(body, ties);
      this.group.add(group);
      this.laid.set(id, { state: s, path, group });
      this.waiting.delete(id);
      this.version++;
    }
  }

  /** Each pillar's leg from its cap down to the ground or the seabed (none on dry ground or a floor). */
  private standLegs() {
    this.legsIn = 0.5;
    let n = 0;
    for (const m of this.pillars()) {
      if (n >= LEGS) break;
      const h = this.world.height(m.x, m.z);
      if (m.y !== undefined && h >= WORLD.SEA_LEVEL + 0.2) continue; // on a floor
      const top = machineGroundY(m, this.ground);
      const depth = top - h;
      if (depth < 0.15) continue;
      _o.position.set(m.x, top, m.z);
      _o.rotation.set(0, m.rot, 0);
      _o.scale.set(1, depth + 0.4, 1);
      _o.updateMatrix();
      this.legs.setMatrixAt(n++, _o.matrix);
    }
    this.legs.count = n;
    this.legs.instanceMatrix.needsUpdate = true;
  }
}
