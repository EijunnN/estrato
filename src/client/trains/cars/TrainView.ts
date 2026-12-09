import * as THREE from "three";
import { pointAt, type Vec3 } from "../../../shared/rules/beltCurve";
import { TRAIN } from "../../../shared/trains/motion";
import type { RailPath } from "../../../shared/trains/railCurve";
import { createSuitMaterial } from "../../character/suitMaterial";
import { type MachinePart, machineGeometry } from "../../machines/machineLibrary";

/** train_model.py: the wagon's load (z −2.9..2.9, grown from its rear) and the headlights at the nose. */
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
  readonly wagon = new THREE.Group();
  private readonly bogies: THREE.Mesh[] = [];
  private readonly fill: THREE.Mesh;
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
  place(path: RailPath, loco: number, wagon: number, nose: number, load: number, night: number) {
    this.car(this.loco, path, loco, TRAIN.BOGIE.loco, nose, 0);
    this.car(this.wagon, path, wagon, TRAIN.BOGIE.wagon, Math.sign(wagon - loco) || 1, 2);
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

  dispose() {
    for (const h of this.halos) h.material.dispose();
    this.beam.dispose();
  }

  /** A car between its two bogies (`first`, `first + 1`), `bogie` m either side of `mid`, facing `dir`. */
  private car(car: THREE.Group, path: RailPath, mid: number, bogie: number, dir: number, first: number) {
    const front = this.bogies[first] as THREE.Mesh;
    const back = this.bogies[first + 1] as THREE.Mesh;
    pointAt(path, mid + bogie * dir, _a, _d);
    orient(front, _a, _d, dir);
    pointAt(path, mid - bogie * dir, _b, _d);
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
