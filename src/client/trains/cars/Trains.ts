import * as THREE from "three";
import { traction } from "../../../shared/freight/config";
import type { MachineState } from "../../../shared/net/protocol";
import type { Vec3 } from "../../../shared/rules/beltCurve";
import { legDistance, legDuration, legSpeed, TANKER, TRAIN } from "../../../shared/trains/motion";
import type { RailPath } from "../../../shared/trains/railCurve";
import { carOffsets, HALF, type TrackLookup } from "../../../shared/trains/trackPath";
import type { TrainState } from "../../../shared/trains/trainState";
import type { Audio } from "../../audio/Audio";
import { Parking, parkingKey } from "../track/parking";
import type { RailTrack } from "../track/RailTrack";
import { CAB, TrainView } from "./TrainView";
import { TrainAudio } from "./trainAudio";

interface Run {
  parking: Parking;
  state: TrainState;
  /** When (performance seconds) its trip began here; its track and the key it was built for. */
  start: number;
  track: RailPath | null;
  key: string;
  view: TrainView;
  /** Where its locomotive is now, and how fast it goes. */
  at: Vec3;
  speed: number;
}
/** A train the map draws: where its locomotive is, its line and whether it runs and carries something. */
export interface TrainMark {
  id: number;
  x: number;
  z: number;
  line: number;
  moving: boolean;
  units: number;
}
const now = () => performance.now() / 1000;
const units = (t: TrainState) => Object.values(t.cargo).reduce((n, v) => n + (v ?? 0), 0);
/**
 * Every train: stopped at its station, or run along its trip between the server's messages (each trip is a route,
 * its length and the seconds since it left, and the motion is the same formula the server uses, so no clock sync is
 * needed), interpolated every frame. TrainAudio gives the moving ones their hum, clack and horn.
 */
export class Trains {
  readonly group = new THREE.Group();
  private readonly all = new Map<number, Run>();
  private readonly sound: TrainAudio;
  private readonly look: TrackLookup;
  private version = -1;
  private eye = new THREE.Vector3();
  constructor(
    private readonly machine: (id: number) => MachineState | undefined,
    private readonly track: RailTrack,
    world: TrackLookup["world"],
    audio: Audio,
    /** How dark it is now, 0..1 (the headlights). */
    private readonly night: () => number,
  ) {
    this.sound = new TrainAudio(audio);
    this.look = {
      world,
      machine: (id) => this.machine(id),
      rail: (id) => this.track.laid.get(id)?.state,
      path: (r) => this.track.path(r),
    };
  }
  set(list: TrainState[]) {
    for (const s of list) {
      let r = this.all.get(s.id);
      if (!r) {
        r = {
          parking: new Parking(this.group),
          state: s,
          start: 0,
          track: null,
          key: "",
          view: new TrainView(),
          at: { x: 0, y: -999, z: 0 },
          speed: 0,
        };
        this.all.set(s.id, r);
        this.group.add(r.view.group);
      } else if (s.leg && !r.state.leg && s.leg.t < 2) this.sound.horn(r.at, this.eye);
      r.state = s;
      r.start = now() - (s.leg?.t ?? 0) / traction(s);
    }
  }
  remove(ids: number[]) {
    for (const id of ids) {
      const r = this.all.get(id);
      if (!r) continue;
      this.group.remove(r.view.group);
      r.parking.clear();
      r.view.dispose();
      this.all.delete(id);
    }
  }
  hasRoute() {
    for (const r of this.all.values()) if (r.state.status !== "no_route") return true;
    return false;
  }
  get(id: number): TrainState | undefined {
    return this.all.get(id)?.state;
  }
  *marks(): Iterable<TrainMark> {
    for (const [id, r] of this.all)
      yield { id, x: r.at.x, z: r.at.z, line: r.state.line, moving: !!r.state.leg, units: units(r.state) };
  }
  update(eye: THREE.Vector3) {
    this.eye.copy(eye);
    const fresh = this.version !== this.track.version;
    this.version = this.track.version;
    const night = this.night();
    for (const r of this.all.values()) {
      if (fresh) r.key = "";
      const at = this.pose(r);
      r.view.group.visible = !!at;
      if (!at || !r.track) continue;
      const tank = r.state.tank ? r.state.tank.litres / TANKER.CAPACITY : undefined;
      r.view.place(
        r.track,
        at.loco,
        at.wagon,
        at.nose,
        units(r.state) / (TRAIN.CAPACITY * (1 + (r.state.cars ?? 0))),
        night,
        tank,
        r.state.cars,
        r.state.twin,
      );
      r.view.loco.getWorldPosition(_v);
      r.at = { x: _v.x, y: _v.y, z: _v.z };
    }
    this.sound.update(this.moving(), eye);
  }
  /** The train whose locomotive is within 2.6 m of the ray, nearest along it (up to `reach`). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): number | null {
    let best: number | null = null;
    let bestT = reach;
    for (const [id, r] of this.all) {
      const q = r.at;
      const t = (q.x - o.x) * d.x + (q.y + 1.8 - o.y) * d.y + (q.z - o.z) * d.z;
      if (t < 0 || t > bestT) continue;
      _v.copy(o).addScaledVector(d, t);
      if (Math.hypot(q.x - _v.x, q.y + 1.8 - _v.y, q.z - _v.z) < 2.6) [best, bestT] = [id, t];
    }
    return best;
  }
  /** Where a rider in train `id`'s cab stands now (`feet`), and the way the locomotive faces; false if it is gone. */
  cab(id: number, feet: THREE.Vector3, ahead: THREE.Vector3): boolean {
    const r = this.all.get(id);
    if (!r?.view.group.visible) return false;
    const loco = r.view.loco;
    loco.updateMatrixWorld();
    loco.localToWorld(feet.copy(CAB));
    ahead.set(0, 0, 1).transformDirection(loco.matrixWorld);
    return true;
  }
  /** The train's track now (rebuilt when its trip or the track changes) and where its cars stand on it. */
  private pose(r: Run): { loco: number; wagon: number; nose: number } | null {
    const s = r.state;
    const key = parkingKey(s);
    if (key !== r.key) {
      r.key = key;
      r.track = r.parking.build(s, this.look, this.track.states());
    }
    if (!r.track) return null;
    let mid = HALF;
    let lead = true;
    r.speed = 0;
    if (s.leg) {
      const k = Math.min((now() - r.start) * traction(r.state), legDuration(s.leg.length));
      mid = HALF + legDistance(s.leg.length, k);
      lead = s.leg.lead;
      r.speed = legSpeed(s.leg.length, k) * traction(s);
    }
    mid += r.parking.offset;
    const o = carOffsets(lead);
    return { loco: mid + o.loco, wagon: mid + o.wagon, nose: lead ? 1 : -1 };
  }
  private *moving() {
    for (const [id, r] of this.all) {
      if (!r.state.leg || !r.track) continue;
      const run = legDistance(
        r.state.leg.length,
        Math.min((now() - r.start) * traction(r.state), legDuration(r.state.leg.length)),
      );
      yield { id, at: r.at, speed: r.speed, run };
    }
  }
}
const _v = new THREE.Vector3();
