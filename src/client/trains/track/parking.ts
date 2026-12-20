import * as T from "three";
import { tailLength, tailRails } from "../../../shared/freight/tail";
import { pointAt } from "../../../shared/rules/beltCurve";
import { measure, type RailPath, railEnd, railPath } from "../../../shared/trains/railCurve";
import type { RailState } from "../../../shared/trains/rails";
import { routeTrack, stationTrack, type TrackLookup } from "../../../shared/trains/trackPath";
import type { TrainState } from "../../../shared/trains/trainState";
import { sleepers, trackGeometry } from "./railGeometry";

const footing = new T.BoxGeometry(1.95, 1, 0.85);
const steel = new T.MeshStandardMaterial({ color: 0xbac2cc, metalness: 0.65, roughness: 0.36 });
const girder = new T.MeshStandardMaterial({ color: 0x434d5b });
const concrete = new T.MeshStandardMaterial({ color: 0x928e87 });

/** Extend the axle path at the rear only. A platform-mounted dead-end track supports any remaining overhang. */
export class Parking {
  offset = 0;
  private deck?: T.Mesh;
  private supports?: T.InstancedMesh;
  private ties?: T.InstancedMesh;
  constructor(private root: T.Group) {}
  clear() {
    this.deck?.geometry.dispose();
    this.deck?.removeFromParent();
    this.ties?.dispose();
    this.ties?.removeFromParent();
    this.supports?.dispose();
    this.supports?.removeFromParent();
    this.supports = undefined;
    this.deck = undefined;
    this.ties = undefined;
    this.offset = 0;
  }
  build(t: TrainState, look: TrackLookup, rails: Iterable<RailState>): RailPath | null {
    this.clear();
    const station = t.at === null ? undefined : look.machine(t.at);
    const main = t.leg ? routeTrack(t.leg.route, look) : station ? stationTrack(station, t.head, look.world) : null;
    if (!main || !tailLength(t)) return main;
    const { steps, id, port, left } = tailRails(t, rails, (i) => look.machine(i)?.type === "train_station");
    const extra = [];
    for (const { rail, rev, through } of steps) {
      const path = look.path(rail);
      extra.push(...(rev ? path.points.slice(0, -1).reverse() : path.points.slice(1)));
      if (through) {
        const m = look.machine(rev ? rail.a : rail.b);
        if (m) extra.push(railEnd(m, 1 - (rev ? rail.aPort : rail.bPort), look.world));
      }
    }
    const end = look.machine(id);
    if (left > 0 && end) {
      const a = railEnd(end, port, look.world);
      const d = left + 0.4;
      const b = { x: a.x + d * a.dx, y: a.y, z: a.z + d * a.dz, dx: -a.dx, dz: -a.dz };
      b.y = Math.max(b.y, look.world.height(b.x, b.z) + 1.1);
      const path = railPath(a, b, look.world);
      extra.push(...path.points.slice(1));
      this.deck = new T.Mesh(trackGeometry(path), [steel, girder]);
      this.ties = sleepers(path, concrete);
      this.deck.receiveShadow = this.deck.castShadow = true;
      const count = Math.ceil(path.length / 5);
      this.supports = new T.InstancedMesh(footing, concrete, count + 1);
      const pier = new T.Object3D(),
        tangent = new T.Vector3();
      for (let i = 1; i <= count; i++) {
        pointAt(path, Math.max(0, (i * path.length) / count - 0.45), pier.position, tangent);
        const p = pier.position;
        const h = Math.max(0.1, p.y - look.world.height(p.x, p.z) - 0.3);
        pier.scale.y = h;
        p.y -= 0.7 + h / 2;
        pier.rotation.y = Math.atan2(tangent.x, tangent.z);
        pier.updateMatrix();
        this.supports.setMatrixAt(i - 1, pier.matrix);
      }
      pier.position.set(b.x, b.y - 0.57, b.z);
      pier.rotation.y = Math.atan2(a.dx, a.dz);
      pier.scale.set(2.23 / 1.95, 0.51, 0.18);
      pier.updateMatrix();
      this.supports.setMatrixAt(count, pier.matrix);
      this.root.add(this.deck, this.ties, this.supports);
    }
    const prepend = t.leg?.lead ?? true;
    const full = measure(prepend ? [...extra.reverse(), ...main.points] : [...main.points, ...extra]);
    if (prepend) this.offset = full.length - main.length;
    return full;
  }
}
export function parkingKey(s: TrainState) {
  return `${s.leg ? JSON.stringify(s.leg.route) : `at:${s.at}:${s.head}`}:${tailLength(s)}:${s.leg?.lead}`;
}
