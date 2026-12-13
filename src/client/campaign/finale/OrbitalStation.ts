import * as T from "three";
import type { CampaignState } from "../../../shared/campaign/phases";
import { TransitYard } from "../../gravity/transitYard";
import { black, flare, gold, Hull, ice, ochre, steel, white } from "./model";

export const stationStage = (c: Pick<CampaignState, "phase" | "completed">) =>
  c.completed ? 4 : Math.min(4, c.phase - 1);

function core() {
  const b = new Hull();
  b.tube(steel, 0, 6, 19);
  b.tube(white, 0, 7, 10);
  for (const s of [-1, 1]) {
    b.tube(black, s * 9, 7, 3);
    b.tube(ice, s * 8, 7.2, 1.3);
    b.tube(ochre, s * 13, 3, 6);
  }
  return b.mesh();
}
function docks() {
  const b = new Hull();
  for (const s of [-1, 1]) {
    b.tube(steel, s * 34, 3, 42);
    b.tube(white, s * 29, 5, 17);
    b.tube(black, s * 46, 6, 7);
    b.tube(gold, s * 48, 6.2, 1);
    b.tube(steel, s * 60, 1, 22);
    b.box(steel, 0, s * 37, 0, 45, 2, 3);
    for (const x of [-20, 20]) {
      b.box(white, x, s * 37, 0, 6, 10, 6);
      b.box(ochre, x, s * 37, 3, 4, 5, 1);
    }
  }
  return b.mesh();
}
function wings() {
  const b = new Hull();
  b.box(steel, 0, 0, -3, 204, 3, 3);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = s * (36 + j * 19);
      b.box(ochre, x, 0, -3, 17, 42, 2);
      b.box(0x214473, x, 0, -1.1, 15, 40, 1);
      for (let y = -15; y <= 15; y += 5) b.box(0x6ca2cd, x, y, 0.65, 15, 0.95, 0.5);
      b.box(0xffce78, x, 0, 1.7, 1.5, 40, 0.5);
    }
    b.box(ice, 102 * s, 0, -2, 2, 4, 3);
  }
  return b.mesh();
}
function wheel(lit: boolean) {
  const b = new Hull();
  for (const radius of [54, 60]) b.add(new T.TorusGeometry(radius, 2, 6, 80), steel);
  b.add(new T.TorusGeometry(57, lit ? 1.7 : 0.65, 6, 80), lit ? ice : ochre);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      x = Math.cos(a),
      y = Math.sin(a);
    const hub = i % 4 === 0;
    if (hub) b.box(steel, x * 31, y * 31, -2, 49, 2, 2, a);
    b.box(hub ? white : black, x * 57, y * 57, 0, hub ? 14 : 9, hub ? 12 : 4, 6, a);
    b.box(lit && !hub ? ice : gold, x * 62, y * 62, 4, 2, hub ? 10 : 3, 2, a);
  }
  return b.mesh();
}
export class OrbitalStation {
  readonly root = new T.Group();
  readonly direction: T.Vector3;
  private readonly stages = [core(), docks(), wings(), wheel(false), wheel(true)];
  private readonly glint = flare(ice);
  private readonly flash = flare(ice);
  private readonly confirmation = flare(gold);
  private readonly beacons = [flare(ice), flare(gold)];
  private readonly yard = new TransitYard();
  private readonly wave = new T.Mesh(
    new T.TorusGeometry(1, 0.014, 6, 104),
    new T.MeshBasicMaterial({
      color: ice,
      fog: false,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  );
  modules = 0;
  private wings = Array.from({ length: 4 }, (_, i) => {
    const h = new Hull(),
      x = i % 2 ? -42 : 42,
      y = i < 2 ? -40 : 40;
    h.box(white, x / 2, y, 0, 42, 2, 2);
    for (let j = -2; j <= 2; j++) {
      h.box(0x4265aa, x + j * 5, y, 0, 4, 17, 1);
      h.box(ice, x + j * 5, y + 8.6, 0, 4, 0.6, 1);
    }
    return h.mesh();
  });
  private age = 100;
  private epic = false;
  private time = 0;
  constructor(stage: T.Object3D, giant: T.Vector3) {
    const side = new T.Vector3(-giant.z, 0, giant.x).normalize();
    this.direction = giant.clone().addScaledVector(side, -0.32);
    this.direction.y += 0.46;
    this.direction.normalize();
    this.root.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), this.direction.clone().negate());
    this.root.rotateZ(-0.32);
    this.glint.position.z = 11;
    this.flash.position.z = 78;
    this.wave.position.z = 76;
    this.flash.visible = this.wave.visible = false;
    for (const [i, m] of this.beacons.entries()) m.position.set(i ? 102 : -102, 0, 4);
    this.confirmation.position.z = 80;
    this.confirmation.rotation.z = Math.PI / 2;
    this.root.add(
      ...this.stages,
      ...this.wings,
      this.glint,
      ...this.beacons,
      this.flash,
      this.confirmation,
      this.yard.root,
      this.wave,
    );
    stage.add(this.root);
  }
  pulseDock(epic: boolean) {
    this.age = 0;
    this.epic = epic;
    this.flash.material.uniforms.tint!.value.copy(epic ? ice : gold);
  }
  /** `transit`: how far the transit yard has grown (transitYard.ts). */
  update(dt: number, eye: T.Vector3, level: number, transit = 0) {
    this.time += dt;
    this.yard.update(this.time, transit);
    this.wings.forEach((wing, i) => {
      wing.visible = this.modules > i * 4;
    });
    this.age += dt;
    this.root.position.copy(eye).addScaledVector(this.direction, 860);
    this.stages.forEach((part, i) => {
      part.visible = i <= level && !(level === 4 && i === 3);
      if (i >= 3) part.rotation.set(0.68, -0.32, this.time * 0.085);
    });
    const blink = Math.max(0, Math.cos(this.time * 3)) ** 16;
    this.glint.scale.setScalar((level === 4 ? 98 : 36) + blink * 38);
    this.glint.material.uniforms.power!.value = 0.45 + blink;
    for (const [i, m] of this.beacons.entries()) {
      m.visible = level === 4;
      m.scale.setScalar(16 + 32 * Math.max(0, Math.sin(this.time * 4 + i * Math.PI)) ** 12);
    }
    const t = this.age / (this.epic ? 3.4 : 1.35);
    this.wave.visible = this.flash.visible = t < 1;
    this.confirmation.visible = this.epic && t < 0.68;
    if (t >= 1) return;
    this.confirmation.scale.set(1450, 80, 1);
    this.confirmation.material.uniforms.power!.value = 3 * Math.max(0, 1 - t / 0.68) ** 2;
    const size = this.epic ? 640 : 165;
    this.wave.scale.setScalar(9 + size * (1 - (1 - t) ** 2));
    this.wave.material.opacity = (1 - t) ** 3;
    this.flash.scale.setScalar(size * 1.9);
    this.flash.material.uniforms.power!.value = 4 * (1 - t) ** 4;
  }
}
