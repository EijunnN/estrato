import * as THREE from "three";
import { DRONE, type DroneState, flightPos, LEG_SECONDS, type Vec3 } from "../../shared/drones/flight";
import { smoothstep } from "../../shared/util/math";
import type { Audio } from "../audio/Audio";
import type { Machines } from "../machines/Machines";
import { DroneView } from "./DroneView";
import { DroneAudio } from "./droneAudio";

/** Rotor speed (rad/s) flying, and idling on the pad while it charges. */
const SPIN = 70;
const IDLE_SPIN = 12;

interface Drone {
  view: DroneView;
  /** The flight, and when (performance seconds) its leg began here; null while it sits on its pad. */
  flight: DroneState | null;
  start: number;
  /** Where it is now (world), and the way it faces. */
  at: Vec3;
  yaw: number;
}

/** A drone the map draws: where it is and the ports it flies between. */
export interface DroneMark {
  home: number;
  target: number;
  x: number;
  z: number;
  away: boolean;
}

const now = () => performance.now() / 1000;
const _p: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Every cargo drone the player can see: those in the air, flown between the server's leg messages (each leg is a
 * start, an end and a duration, so no clock sync is needed), and those resting on their port's pad. They face where
 * they cruise to, lean into it, spin their rotors and carry their pod while loaded; DroneAudio gives them their buzz.
 */
export class Drones {
  readonly group = new THREE.Group();
  private readonly all = new Map<number, Drone>();
  private readonly audio: DroneAudio;

  constructor(
    private readonly machines: Machines,
    audio: Audio,
    /** How dark it is now, 0..1 (the lights' halos). */
    private readonly night: () => number,
  ) {
    this.audio = new DroneAudio(audio);
  }

  /** Legs that just began (the welcome's flights, or a "drones" message). */
  set(list: DroneState[]) {
    for (const f of list) {
      const d = this.drone(f.id);
      d.flight = f;
      d.start = now() - f.t;
    }
  }

  /** Drones back on their pads. */
  land(ids: number[]) {
    for (const id of ids) {
      const d = this.all.get(id);
      if (d) d.flight = null;
    }
  }

  *marks(): Iterable<DroneMark> {
    for (const [home, d] of this.all)
      yield { home, target: d.flight?.target ?? home, x: d.at.x, z: d.at.z, away: !!d.flight };
  }

  update(dt: number, eye: THREE.Vector3) {
    const t = now();
    const night = this.night();
    for (const [id, d] of this.all) {
      const port = this.machines.placed.get(id);
      if (!d.flight && !port?.state.hasDrone) {
        this.group.remove(d.view.group);
        d.view.dispose();
        this.all.delete(id);
      }
    }
    for (const p of this.machines.placed.values())
      if (p.state.type === "drone_port" && p.state.hasDrone) this.drone(p.state.id);
    for (const [id, d] of this.all) {
      const f = d.flight;
      let spin = 0;
      let tilt = 0;
      if (f) {
        const k = Math.min(t - d.start, f.dur);
        flightPos(f, k, _p);
        const cruise = f.phase === "outbound" || f.phase === "returning";
        const dx = f.b.x - f.a.x;
        const dz = f.b.z - f.a.z;
        if (cruise && Math.hypot(dx, dz) > 1) {
          d.yaw = Math.atan2(dx, dz);
          // Lean in while it speeds up and cruises, level out as it slows over the pad.
          tilt = 0.16 * (1 - smoothstep(0.75, 1, k / f.dur)) * smoothstep(0, 0.15, k / f.dur);
        }
        spin = SPIN * (cruise ? 1 : 1.15);
      } else {
        const p = this.machines.placed.get(id);
        if (!p) continue;
        _p.x = p.state.x;
        _p.y = p.view.group.position.y + DRONE.PAD_Y;
        _p.z = p.state.z;
        d.yaw = p.view.group.rotation.y;
        spin = (p.state.recharge ?? 0) > 0 || p.state.droneStatus === "charging" ? IDLE_SPIN : 0;
      }
      d.at.x = _p.x;
      d.at.y = _p.y;
      d.at.z = _p.z;
      d.view.group.position.set(_p.x, _p.y, _p.z);
      d.view.group.rotation.y = d.yaw;
      d.view.update(dt, spin, !!f?.cargo, tilt, night);
    }
    this.audio.update(this.flying(), eye);
  }

  /** The flying drones as the audio hears them: where, and how hard the rotors work (vertical legs are loudest). */
  private *flying() {
    for (const [id, d] of this.all) {
      if (!d.flight) continue;
      const vertical = d.flight.phase in LEG_SECONDS;
      yield { id, at: d.at, effort: vertical ? 1 : 0.7 };
    }
  }

  private drone(id: number): Drone {
    let d = this.all.get(id);
    if (!d) {
      d = { view: new DroneView(), flight: null, start: 0, at: { x: 0, y: -1000, z: 0 }, yaw: 0 };
      this.all.set(id, d);
      this.group.add(d.view.group);
    }
    return d;
  }
}
