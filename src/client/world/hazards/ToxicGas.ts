import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { smoothstep } from "../../../shared/util/math";
import { TOXIC, type WorldGen } from "../../../shared/world/worldgen";
import { ParticleCloud, puff } from "../../machines/fx/ParticleCloud";

/** Gas shows within this distance of the camera (m); the near part gets denser, smaller puffs. */
const RANGE = 230;
const NEAR = 90;
/** Spots tried per second near the camera and farther out (only those in toxic air emit). */
const NEAR_TRIES = 70;
const FAR_TRIES = 330;
/** The air's own drift (m/s), slower than smoke's breeze. */
const DRIFT_X = 0.25;
const DRIFT_Z = 0.14;
const SICK_FOG = new THREE.Color("#a6b84a");
const FOG_DENSITY = 0.0042;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const _p = puff();

/**
 * Toxic zones made visible: low acid-green vapour drifting over the ground
 * wherever the air is toxic around the camera, so a zone reads from far away
 * before anyone walks in; once inside, the fog thickens and turns a sickly green.
 */
export class ToxicGas {
  readonly group = new THREE.Group();
  private readonly cloud = new ParticleCloud(1500, "smoke", 0.2, 0.25);
  private owedNear = 0;
  private owedFar = 0;
  /** How far inside the gas the camera is, smoothed (0..1). */
  private inside = 0;
  /** The clean air's fog color (DayNight tints it with the hour), and how lit the gas is (dim at night). */
  readonly clean = new THREE.Color("#a9c2d6");
  light = 1;
  private readonly sick = new THREE.Color();

  constructor(
    private readonly world: WorldGen,
    private readonly ground: { height(x: number, z: number): number },
    private readonly fog: THREE.FogExp2 | null,
  ) {
    this.group.add(this.cloud.mesh);
  }

  update(dt: number, eye: THREE.Vector3) {
    this.owedNear += NEAR_TRIES * dt;
    this.owedFar += FAR_TRIES * dt;
    for (; this.owedNear >= 1; this.owedNear--) this.tryEmit(eye, true);
    for (; this.owedFar >= 1; this.owedFar--) this.tryEmit(eye, false);
    this.cloud.update(dt, DRIFT_X, DRIFT_Z);
    const here = smoothstep(TOXIC.THRESHOLD, TOXIC.THRESHOLD + 0.25, this.world.toxicity(eye.x, eye.z));
    this.inside += (here - this.inside) * Math.min(1, dt * 1.2);
    if (!this.fog) return;
    this.sick.copy(SICK_FOG).multiplyScalar(this.light);
    this.fog.color.lerpColors(this.clean, this.sick, this.inside * 0.85);
    this.fog.density = FOG_DENSITY + this.inside * 0.0095;
  }

  dispose() {
    this.group.removeFromParent();
    this.cloud.dispose();
  }

  /** A random spot near the camera or farther out; a puff there if its air is toxic. */
  private tryEmit(eye: THREE.Vector3, near: boolean) {
    const r = near ? Math.sqrt(Math.random()) * NEAR : rnd(NEAR, RANGE);
    const a = Math.random() * Math.PI * 2;
    const x = eye.x + Math.cos(a) * r;
    const z = eye.z + Math.sin(a) * r;
    const tox = this.world.toxicity(x, z);
    if (tox <= TOXIC.THRESHOLD) return;
    const thick = smoothstep(TOXIC.THRESHOLD, 1, tox);
    const k = rnd(0.85, 1.1);
    _p.x = x;
    _p.y = Math.max(this.ground.height(x, z), WORLD.SEA_LEVEL) + rnd(0.3, near ? 1.6 : 4.5);
    _p.z = z;
    _p.vx = rnd(-0.2, 0.2);
    _p.vy = rnd(0.02, 0.12);
    _p.vz = rnd(-0.2, 0.2);
    _p.life = rnd(8, 13);
    _p.from = near ? rnd(3, 5) : rnd(10, 15);
    _p.to = near ? rnd(8, 12) : rnd(20, 30);
    // Acid yellow-green: it must read against the grass and the trees.
    _p.r = 0.66 * k;
    _p.g = 0.92 * k;
    _p.b = 0.16 * k;
    _p.a = (near ? 0.34 : 0.8) * (0.6 + 0.4 * thick);
    _p.lift = 0.01;
    _p.drag = 0.15;
    this.cloud.emit(_p);
  }
}
