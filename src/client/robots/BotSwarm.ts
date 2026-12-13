import * as THREE from "three";
import type { RobotServerMsg } from "../../shared/robots/msgs";
import { ROBOTS } from "../../shared/robots/robots";
import { BOT_ROTORS } from "../frontier/frontierModels";
import { machineGeometry } from "../machines/machineLibrary";
import { machineMaterial } from "../materials/industrialMaterial";
import { haloTexture } from "../overclock/coreMaterial";

type Fly = Extract<RobotServerMsg, { t: "robot_fly" }>;

/** Bots are drawn this much larger than modeled, and hover this high over the piece they work on (m). */
const SIZE = 1.7;
const HOVER = 1.7;
const beamGeo = new THREE.CylinderGeometry(0.015, 0.05, 1, 6, 1, true).translate(0, -0.5, 0);
const UP = new THREE.Vector3(0, 1, 0);

/** One construction mini-drone: body, four rotors, a nav light and the plasma beam it welds with. */
class BotView {
  readonly group = new THREE.Group();
  private readonly rotors: THREE.Mesh[] = [];
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly halo: THREE.Sprite;
  private turn = Math.random() * 6;

  constructor() {
    const paint = machineMaterial(36);
    const body = new THREE.Mesh(machineGeometry("constructor_bot_body"), paint);
    body.castShadow = true;
    this.group.add(body);
    for (const [x, y, z] of BOT_ROTORS) {
      const r = new THREE.Mesh(machineGeometry("constructor_bot_rotor"), paint);
      r.position.set(x, y, z);
      this.rotors.push(r);
      this.group.add(r);
    }
    const lit = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending };
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ ...lit, color: "#ffc36a" }));
    this.beam.scale.set(1, HOVER / SIZE, 1);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...lit, map: haloTexture(), color: "#ffb347" }));
    this.group.add(this.beam, this.halo);
    this.group.scale.setScalar(SIZE);
  }

  update(dt: number, welding: boolean) {
    this.turn += dt * 55;
    this.rotors.forEach((r, i) => {
      r.rotation.y = (i === 0 || i === 3 ? 1 : -1) * this.turn;
    });
    this.beam.visible = welding;
    this.beam.material.opacity = 0.55 + 0.45 * Math.random();
    this.halo.scale.setScalar(welding ? 0.9 + Math.random() * 0.5 : 0.45);
    this.halo.material.opacity = welding ? 1 : 0.7;
  }

  dispose() {
    this.beam.material.dispose();
    this.halo.material.dispose();
  }
}

interface Trip {
  view: BotView;
  tower: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  home: THREE.Vector3;
  t: number;
  secs: number;
  work: number;
  /** It welds (a piece of a job) instead of handing cargo to a player. */
  welds: boolean;
  /** When it turned back for its tower (0: not yet), and how long that flight takes. */
  back: number;
  backSecs: number;
  sparkIn: number;
}

const ease = (k: number) => k * k * (3 - 2 * k);

/**
 * The mini-drones in the air, animated from the server's "robot_fly": each leaves its tower's deck in an arc, hovers
 * over its piece welding it (a beam and a shower of sparks) or hands its cargo over, and flies back home.
 */
export class BotSwarm {
  readonly group = new THREE.Group();
  *sounds() {
    for (const t of this.trips.values())
      yield { pos: t.view.group.position, welding: t.welds && t.t >= t.secs && !t.back };
  }
  private readonly trips = new Map<string, Trip>();
  private readonly at = new THREE.Vector3();

  constructor(
    /** A tower's take-off deck, in the world (false: no such tower). */
    private readonly dock: (tower: number, out: THREE.Vector3) => boolean,
    private readonly sparks: (at: THREE.Vector3, up: THREE.Vector3) => void,
  ) {}

  get flying() {
    return this.trips.size;
  }

  fly(m: Fly) {
    const key = `${m.tower}:${m.bot}`;
    const old = this.trips.get(key);
    const home = new THREE.Vector3();
    if (!this.dock(m.tower, home)) return;
    const view = old?.view ?? new BotView();
    const from = old ? view.group.position.clone() : home.clone();
    if (!old) this.group.add(view.group);
    const to = new THREE.Vector3(m.x, m.y + HOVER, m.z);
    const more = { welds: m.to === undefined, back: 0, backSecs: 0, sparkIn: 0 };
    this.trips.set(key, { view, tower: m.tower, from, to, home, t: 0, secs: m.secs, work: m.work, ...more });
  }

  update(dt: number) {
    for (const [key, trip] of this.trips) {
      trip.t += dt;
      const p = trip.view.group.position;
      let welding = false;
      if (trip.t < trip.secs) this.glide(p, trip.from, trip.to, trip.t / trip.secs);
      else if (trip.t < trip.secs + trip.work) {
        p.copy(trip.to);
        p.y += Math.sin(trip.t * 9) * 0.04;
        welding = trip.welds;
        trip.sparkIn -= dt;
        if (welding && trip.sparkIn <= 0) {
          trip.sparkIn = 0.05;
          this.sparks(this.at.set(trip.to.x, trip.to.y - HOVER + 0.1, trip.to.z), UP);
        }
      } else {
        if (!trip.back) {
          trip.back = trip.t;
          trip.from.copy(p);
          trip.backSecs = Math.max(0.4, p.distanceTo(trip.home) / ROBOTS.SPEED);
        }
        const k = (trip.t - trip.back) / trip.backSecs;
        if (k >= 1) {
          this.group.remove(trip.view.group);
          trip.view.dispose();
          this.trips.delete(key);
          continue;
        }
        this.glide(p, trip.from, trip.home, k);
      }
      trip.view.update(dt, welding);
    }
  }

  /** From `a` to `b` in a shallow arc, nose toward where it goes. */
  private glide(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, k: number) {
    const e = ease(Math.min(1, k));
    p.lerpVectors(a, b, e);
    p.y += Math.sin(e * Math.PI) * Math.min(ROBOTS.CRUISE, a.distanceTo(b) * 0.18);
  }
}
