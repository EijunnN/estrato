import * as THREE from "three";
import type { MachineState } from "../../../shared/net/protocol";
import { isBurner } from "../../../shared/petro/types";
import { petroVents } from "../../petro/petroSound";
import { REFINING_ANCHORS } from "../../refining/refiningModels";
import type { Machines } from "../Machines";
import { MACHINE_ANCHORS } from "../machineLibrary";
import { ParticleCloud, puff } from "./ParticleCloud";

/** No effects past this distance from the camera (m); beyond half of it, half as many. */
const RANGE = 180;
/** The breeze smoke drifts with (m/s), the same way the grass leans. */
const WIND_X = 0.62;
const WIND_Z = 0.33;
/** Drill dust by what the extractor drills (rgb 0..1); anything else is rock grey. */
const DUST: Record<string, readonly [number, number, number]> = {
  ferrite_ore: [0.5, 0.36, 0.3],
  coal: [0.2, 0.2, 0.21],
  copper_ore: [0.33, 0.45, 0.4],
};
const ROCK = [0.45, 0.42, 0.38] as const;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const _p = puff();
const vent = new THREE.Vector3(0, 8, 0),
  frost = new THREE.Vector3(0, 5.7, -0.95);
const stacks = [-4.8, 4.8].map((x) => new THREE.Vector3(x, 23.9, -4.88));
/** Two fixed pools for nearby working machines. */
export class MachineSmoke {
  readonly group = new THREE.Group();
  private readonly smoke = new ParticleCloud(512, "smoke", 0.9);
  private readonly sparks = new ParticleCloud(192, "spark", 0, 0.02);
  /** Puffs owed to each machine (fractional emission carried between frames). */
  private readonly owed = new Map<number, number>();
  constructor(private readonly machines: Machines) {
    this.group.add(this.smoke.mesh, this.sparks.mesh);
  }
  update(dt: number, eye: THREE.Vector3) {
    for (const { state: m, view } of this.machines.placed.values()) {
      if (!m.working) {
        this.owed.delete(m.id);
        if (m.type === "thermal") this.owed.delete(-m.id);
        continue;
      }
      const dx = m.x - eye.x;
      const dz = m.z - eye.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > RANGE * RANGE) continue;
      const lod = d2 > (RANGE / 2) ** 2 ? 0.5 : 1;
      const y0 = view.group.position.y;
      if (m.type === "generator") this.exhaust(m, y0, dt * lod);
      else if (m.type === "smelter") this.furnace(m, y0, dt * lod);
      else if (m.type === "extractor") this.dust(m, y0, dt * lod);
      else if (m.type === "assembler" && view.struck) this.strike(m, y0);
      else if (m.type === "cooling_tower" || m.type === "cryostat")
        this.steam(m, y0, dt * lod, m.type === "cryostat" ? frost : vent, m.type === "cryostat" ? 0.42 : 1.45);
      else if (m.type === "thermal") for (const stack of stacks) this.steam(m, y0, dt * lod, stack, 1.6);
      else if (m.type === "turbine") this.steam(m, y0, dt * lod, MACHINE_ANCHORS.turbineSteam, 1);
      else if (m.type === "reactor") this.steam(m, y0, dt * lod, REFINING_ANCHORS.reactorSteam, 2.2);
      else if (m.type === "refinery") this.steam(m, y0, dt * lod * 0.6, REFINING_ANCHORS.refineryStack, 0.7);
      else
        petroVents(m.type, (at, big) => {
          this.steam(m, y0, dt * lod, at, big);
          if (!isBurner(m.type) || m.load < 0.01 || d2 > 55 ** 2 || Math.random() > dt * 24) return;
          place(m, y0, at, 0.055);
          shoot(rnd(-0.3, 0.3), 1.2 + m.load, rnd(-0.3, 0.3), 0.25, 0.25 + big * 0.38, 0.08);
          tint(6, 1.3, 0.15, 0.25 + 0.5 * m.load, 1, 0.2);
          this.sparks.emit(_p);
        });
    }
    this.smoke.update(dt, WIND_X, WIND_Z);
    this.sparks.update(dt, 0, 0);
  }
  /** Whole puffs a machine emits this frame at `rate` per second. */
  private due(id: number, rate: number, dt: number): number {
    const owed = (this.owed.get(id) ?? Math.random()) + rate * dt;
    const n = Math.floor(owed);
    this.owed.set(id, owed - n);
    return n;
  }
  private exhaust(m: MachineState, y0: number, dt: number) {
    const load = Math.max(0.15, m.load);
    for (let n = this.due(m.id, 4 + 10 * load, dt); n > 0; n--) {
      place(m, y0, MACHINE_ANCHORS.generatorSmoke, 0.08);
      const g = rnd(0.13, 0.19);
      shoot(rnd(-0.15, 0.15), rnd(1.6, 2.2) + load, rnd(-0.15, 0.15), rnd(4, 6.5), 0.5 + 0.2 * load, 1.8 + 1.8 * load);
      tint(g, g * 0.97, g * 0.94, 0.45, 0.25, 0.35);
      this.smoke.emit(_p);
    }
  }
  private furnace(m: MachineState, y0: number, dt: number) {
    for (let n = this.due(m.id, 7, dt); n > 0; n--) {
      place(m, y0, MACHINE_ANCHORS.smelterSmoke, 0.08);
      const g = rnd(0.36, 0.44);
      shoot(rnd(-0.15, 0.15), rnd(1.2, 1.8), rnd(-0.15, 0.15), rnd(4.5, 7), 0.42, rnd(2.4, 3.2));
      tint(g * 1.06, g, g * 0.9, 0.5, 0.25, 0.35);
      this.smoke.emit(_p);
    }
    if (Math.random() < dt * 3.1) {
      place(m, y0, MACHINE_ANCHORS.smelterSmoke, 0.12);
      shoot(rnd(-0.3, 0.3), rnd(1.8, 3), rnd(-0.3, 0.3), rnd(1.2, 2.2), rnd(0.14, 0.22), 0.03);
      tint(7, 2.4, 0.5, 1, 0.7, 0.35);
      this.sparks.emit(_p);
    }
  }
  private dust(m: MachineState, y0: number, dt: number) {
    const [r, g, b] = DUST[m.ore ?? ""] ?? ROCK;
    for (let n = this.due(m.id, 24, dt); n > 0; n--) {
      // Puffed up around the auger's collar, or pushed out from under the pad's rim; low, settling quickly.
      const a = Math.random() * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const collar = Math.random() < 0.4;
      const out = collar ? rnd(0.2, 0.45) : MACHINE_ANCHORS.extractorRim + rnd(0, 0.2);
      const k = rnd(0.9, 1.1);
      place(m, y0, MACHINE_ANCHORS.extractorDust, 0);
      _p.x += ca * out;
      _p.z += sa * out;
      if (!collar) _p.y = y0 + 0.12;
      const v = collar ? rnd(0.3, 0.8) : rnd(0.5, 1.1);
      shoot(ca * v, collar ? rnd(0.5, 1.1) : rnd(0.15, 0.5), sa * v, rnd(1.4, 2.4), 0.35, collar ? 1 : rnd(1.3, 1.9));
      tint(r * k, g * k, b * k, 0.75, -0.12, 1.3);
      this.smoke.emit(_p);
    }
  }
  /** Steam from a stack (`at`), `big` times a turbine's: bright white billows rising fast, more with load. */
  private steam(m: MachineState, y0: number, dt: number, at: THREE.Vector3, big: number) {
    const load = m.type === "refinery" ? 0.5 : Math.max(0.2, m.load);
    for (
      let n = this.due(m.type === "thermal" && at.x < 0 ? -m.id : m.id, (5 + 8 * load) * Math.sqrt(big), dt);
      n > 0;
      n--
    ) {
      place(m, y0, at, 0.25 * big);
      const w = rnd(0.88, 0.96);
      const up = (rnd(2.6, 3.4) + 1.4 * load) * Math.sqrt(big);
      shoot(
        rnd(-0.25, 0.25),
        m.type === "cryostat" ? -up * 0.55 : up,
        m.type === "cryostat" ? -0.95 : rnd(-0.25, 0.25),
        rnd(3.5, 5) * Math.sqrt(big),
        (0.9 + 0.3 * load) * big,
        rnd(4, 5.5) * big,
      );
      tint(w, w, w * 1.01, 0.62, 0.35, 0.45);
      this.smoke.emit(_p);
    }
  }
  /** The press lands: hot sparks spray out over the die and fall, with a whiff of smoke. */
  private strike(m: MachineState, y0: number) {
    for (let i = 0; i < 22; i++) {
      place(m, y0, MACHINE_ANCHORS.assemblerDie, 0.15);
      const a = Math.random() * Math.PI * 2;
      const v = rnd(2.2, 5);
      shoot(Math.cos(a) * v, rnd(2, 4.5), Math.sin(a) * v, rnd(0.55, 1.1), rnd(0.15, 0.24), 0.04);
      tint(12, rnd(5, 8), 2, 1, -9.8, 0.6);
      this.sparks.emit(_p);
    }
    place(m, y0, MACHINE_ANCHORS.assemblerDie, 0.2);
    shoot(0, 0.8, 0, 1.6, 0.35, 1.1);
    tint(0.62, 0.62, 0.6, 0.25, 0.25, 0.35);
    this.smoke.emit(_p);
  }
  dispose() {
    this.group.removeFromParent();
    this.smoke.dispose();
    this.sparks.dispose();
  }
}
/** Motion, life and size of `_p`. */
function shoot(vx: number, vy: number, vz: number, life: number, from: number, to: number) {
  _p.vx = vx;
  _p.vy = vy;
  _p.vz = vz;
  _p.life = life;
  _p.from = from;
  _p.to = to;
}
/** Color (HDR allowed for sparks), peak opacity, lift and drag of `_p`. */
function tint(r: number, g: number, b: number, a: number, lift: number, drag: number) {
  _p.r = r;
  _p.g = g;
  _p.b = b;
  _p.a = a;
  _p.lift = lift;
  _p.drag = drag;
}
/** World position of a machine-local point (turned with the machine, on its ground), jittered by `j`, into `_p`. */
function place(m: MachineState, y0: number, local: THREE.Vector3, j: number) {
  const c = Math.cos(m.rot);
  const s = Math.sin(m.rot);
  _p.x = m.x + local.x * c + local.z * s + rnd(-j, j);
  _p.y = y0 + local.y;
  _p.z = m.z - local.x * s + local.z * c + rnd(-j, j);
}
