import * as THREE from "three";
import type { Vec3 } from "../../../shared/rules/beltCurve";
import { TRAIN } from "../../../shared/trains/motion";
import type { RailPath } from "../../../shared/trains/railCurve";
import { createSuitMaterial } from "../../character/suitMaterial";
import { axle, moduleCar } from "../../freight/convoy";
import { type MachinePart, machineGeometry } from "../../machines/machineLibrary";

/** train_model.py: the wagon's load (z −2.9..2.9, grown from its rear) and the headlights at the nose. */
type TExtra = { car: THREE.Group; engine: boolean };
const FILL_HALF = 2.9;
const LAMPS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.82, 1.05, 3.62],
  [0.82, 1.05, 3.62],
];
/** Where a rider rides (loco space): the eye just ahead of the windshield, over the nose, looking down the track. */
export const CAB = new THREE.Vector3(0, 1.45, 3.25);

let material: THREE.MeshStandardMaterial | null = null;
let glow: THREE.CanvasTexture | null = null;

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.3, "rgba(255,255,255,0.5)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

const _a: Vec3 = { x: 0, y: 0, z: 0 };
const _b: Vec3 = { x: 0, y: 0, z: 0 };
const _d: Vec3 = { x: 0, y: 0, z: 1 };

/**
 * One electric train: the locomotive and its wagon, each car riding on its own two bogies (each turned to the track
 * under it) so they bend through curves, the wagon's load growing with its cargo and the locomotive's headlights
 * (a spotlight and two halos that bloom at night).
 */
export class TrainView {
  readonly group = new THREE.Group();
  readonly loco = new THREE.Group();
  private extras: TExtra[] = [];
  readonly wagon = new THREE.Group();
  private readonly bogies: THREE.Mesh[] = [];
  private readonly fill: THREE.Mesh;
  /** The tank wagon behind the wagon, built the first time the train couples one (G11). */
  private tanker?: { car: THREE.Group; fill: THREE.Mesh };
  private readonly beam = new THREE.SpotLight("#fff2d6", 0, 90, 0.42, 0.55, 1.4);
  private readonly halos: THREE.Sprite[] = [];

  constructor() {
    material ??= createSuitMaterial(0, false);
    const mesh = (name: MachinePart, parent: THREE.Object3D) => {
      const m = new THREE.Mesh(machineGeometry(name), material ?? undefined);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    mesh("train_loco", this.loco);
    mesh("train_loco_lights", this.loco).castShadow = false;
    mesh("train_wagon", this.wagon);
    this.fill = mesh("train_wagon_fill", this.wagon);
    for (let i = 0; i < 4; i++) this.bogies.push(mesh("train_bogie", this.group));
    this.group.add(this.loco, this.wagon);
    this.beam.position.set(0, 1.2, 3.7);
    this.beam.target.position.set(0, -1, 40);
    this.loco.add(this.beam, this.beam.target);
    glow ??= glowTexture();
    for (const [x, y, z] of LAMPS) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glow, color: "#fff4dc", blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      s.position.set(x, y, z + 0.1);
      this.loco.add(s);
      this.halos.push(s);
    }
  }

  /**
   * Stand the train on `path`: its locomotive's middle `loco` m along it (nose ahead if `nose` is +1, back if
   * −1), its wagon's middle at `wagon` m; `load` 0..1 fills the wagon; `night` 0..1 lights the lamps.
   */
  place(
    path: RailPath,
    loco: number,
    wagon: number,
    nose: number,
    load: number,
    night: number,
    tank?: number,
    cars = 0,
    twin = false,
  ) {
    this.car(this.loco, path, loco, TRAIN.BOGIE.loco, nose, 0);
    this.car(this.wagon, path, wagon, TRAIN.BOGIE.wagon, Math.sign(wagon - loco) || 1, 2);
    this.couple(tank);
    if (this.tanker && tank !== undefined) {
      // One more car, as far behind the wagon as the wagon is behind the locomotive; its band grows with its load.
      this.car(this.tanker.car, path, 2 * wagon - loco, TRAIN.BOGIE.wagon, Math.sign(wagon - loco) || 1, 4);
      this.tanker.fill.visible = tank > 0.004;
      this.tanker.fill.scale.z = Math.max(0.001, Math.min(1, tank));
    }
    const size = cars + Number(twin);
    for (let i = 0; i < Math.max(size, this.extras.length); i++) {
      const engine = i === cars && twin;
      const first = 6 + i * 2;
      let extra = this.extras[i];
      if (i < size && (!extra || extra.engine !== engine)) {
        extra?.car.removeFromParent();
        extra = { car: moduleCar(engine, this.loco), engine };
        this.extras[i] = extra;
        this.group.add(extra.car);
        for (let j = first; j < first + 2; j++)
          if (!this.bogies[j]) {
            const bogie = this.bogies[0]!.clone();
            this.bogies[j] = bogie;
            this.group.add(bogie);
          }
      }
      if (!extra) continue;
      extra.car.visible = this.bogies[first]!.visible = this.bogies[first + 1]!.visible = i < size;
      if (i < size)
        this.car(extra.car, path, wagon + (wagon - loco) * (i + 1 + Number(tank !== undefined)), 2.2, -nose, first);
    }
    const k = Math.max(0.001, Math.min(1, load));
    this.fill.visible = load > 0.004;
    this.fill.scale.z = k;
    this.fill.position.z = -FILL_HALF * (1 - k);
    this.beam.intensity = 260 * night;
    for (const h of this.halos) {
      h.material.opacity = 0.35 + 0.65 * night;
      h.scale.setScalar(0.7 + 1.6 * night);
    }
  }

  /** Show or hide the tank wagon and its two bogies (`tank`: its load 0..1, undefined: none coupled). */
  private couple(tank?: number) {
    if (tank !== undefined && !this.tanker) {
      const car = new THREE.Group();
      const mesh = (name: string, parent: THREE.Object3D) => {
        const m = new THREE.Mesh(machineGeometry(name), material ?? undefined);
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
      };
      mesh("train_tanker", car);
      this.tanker = { car, fill: mesh("train_tanker_fill", car) };
      for (let i = 0; i < 2; i++) this.bogies[4 + i] = mesh("train_bogie", this.group);
      this.group.add(car);
    }
    if (!this.tanker) return;
    this.tanker.car.visible = tank !== undefined;
    for (const b of this.bogies.slice(4, 6)) b.visible = tank !== undefined;
  }

  dispose() {
    for (const h of this.halos) h.material.dispose();
    this.beam.dispose();
  }

  /** A car between its two bogies (`first`, `first + 1`), `bogie` m either side of `mid`, facing `dir`. */
  private car(car: THREE.Group, path: RailPath, mid: number, bogie: number, dir: number, first: number) {
    const front = this.bogies[first] as THREE.Mesh;
    const back = this.bogies[first + 1] as THREE.Mesh;
    axle(path, mid + bogie * dir, _a, _d);
    orient(front, _a, _d, dir);
    axle(path, mid - bogie * dir, _b, _d);
    orient(back, _b, _d, dir);
    car.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
    const dx = _a.x - _b.x;
    const dz = _a.z - _b.z;
    car.rotation.set(-Math.atan2(_a.y - _b.y, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, "YXZ");
  }
}

/** Put a bogie at `p` turned along the track (`d`, flipped if the car runs backward along it). */
function orient(o: THREE.Object3D, p: Vec3, d: Vec3, dir: number) {
  o.position.set(p.x, p.y, p.z);
  o.rotation.set(-Math.atan2(d.y * dir, Math.hypot(d.x, d.z)), Math.atan2(d.x * dir, d.z * dir), 0, "YXZ");
}
