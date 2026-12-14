import * as T from "three";
import { legProgress } from "../../../shared/horizon/deep";
import type { HState } from "../../../shared/horizon/model";
import type { Member } from "../../../shared/orbit/model";
import { cosmos } from "../../orbit/art/sky";
import { RemoteAvatar } from "../../remote/RemoteAvatar";
import { Base } from "./base";
import { Crown } from "./crown";
import { additive, BERTH, ease, Ship, WAY, yard } from "./models";

/** Where Umbra is in the deep region for a leg done to `k` (0: at the yard, far behind; 1: berthed at the base). */
export const shipAt = (k: number, out = new T.Vector3()) => {
  const s = 1 - ease(k);
  return out.set(BERTH.x, BERTH.y + 70 * s, BERTH.z + WAY * s);
};

/**
 * The deep region: the base and the crown around the singularity, lit amber from the disc and cold from behind, the
 * ship on its way in or out, and everybody who is out here. One scene for whoever walks it and whoever rides in.
 */
export class DeepScene {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(72, 1, 0.05, 4600);
  readonly base = new Base();
  readonly crown: Crown;
  readonly ship = new Ship();
  readonly lamp = new T.PointLight(0xd8f4ff, 0, 30);
  /** Seconds into the commissioning sequence, or -1. */
  show = -1;
  private readonly sky = cosmos(true);
  private readonly dock = new T.Group();
  private readonly streaks: T.InstancedMesh;
  private readonly seeds: number[] = [];
  private readonly avatars = new Map<number, RemoteAvatar>();
  private stage = -1;
  private flow = 0;
  private last = 0;
  constructor(private readonly low: boolean) {
    this.crown = new Crown(low);
    const disc = new T.DirectionalLight(0xffb170, 2.9);
    disc.position.set(70, 26, -260);
    const cold = new T.DirectionalLight(0x9cc4ff, 0.55);
    cold.position.set(-40, 80, 160);
    this.dock.position.copy(shipAt(0));
    const n = low ? 90 : 260;
    this.streaks = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.035, 1), additive(0.75, 0.9, 1, 0.5), n);
    this.streaks.frustumCulled = false;
    for (let i = 0; i < n * 3; i++) this.seeds.push(Math.random());
    this.scene.add(this.sky, disc, cold, new T.HemisphereLight(0x8fb4e8, 0x2a1c14, 0.5), this.lamp);
    this.scene.add(this.base.group, this.crown.group, this.ship.root, this.dock, this.streaks);
  }
  /** Progress of the ship's leg now, with the seconds since the state was heard taken off what was left. */
  static progress(h: HState, since: number) {
    const u = h.umbra;
    return u ? legProgress(u, u.left ? Math.max(0, u.left - since) : 0) : 0;
  }
  update(h: HState, seed: number, crew: Member[], self: number, t: number, dt: number, k: number, light: boolean) {
    const eye = this.camera.position;
    if (h.yard !== this.stage) {
      this.stage = h.yard;
      this.dock.clear();
      this.dock.add(yard(h.yard, this.low));
    }
    this.ship.root.visible = !!h.umbra;
    shipAt(k, this.ship.root.position);
    const speed = (k - this.last) / Math.max(dt, 1e-3);
    this.last = k;
    this.flow = T.MathUtils.lerp(this.flow, Math.min(1, Math.abs(speed) * 55), 0.06);
    const burn = h.umbra?.left ? (Math.abs(k - 0.5) > 0.18 && k > 0.02 && k < 0.98 ? 1 : 0.35) : 0;
    this.ship.update(dt, burn, eye, !(h.umbra?.left && h.umbra.at === "deep"));
    const m = new T.Matrix4();
    const n = this.streaks.count;
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [this.seeds[i * 3]!, this.seeds[i * 3 + 1]!, this.seeds[i * 3 + 2]!];
      const z = ((c + t * (0.8 + a) * 0.9 * Math.sign(speed || 1)) % 1) * 2 - 1;
      const r = 9 + b * 70;
      m.makeScale(1, 1, 4 + 60 * this.flow).setPosition(
        eye.x + Math.cos(a * 6.283) * r,
        eye.y + Math.sin(a * 6.283) * r,
        eye.z + z * 260,
      );
      this.streaks.setMatrixAt(i, m);
    }
    this.streaks.instanceMatrix.needsUpdate = true;
    this.streaks.visible = this.flow > 0.03;
    (this.streaks.material as T.MeshBasicMaterial).opacity = 0.55 * this.flow;
    this.base.update(h, seed, t);
    this.crown.update(h.grid, eye, t, this.show);
    this.lamp.position.copy(eye);
    this.lamp.intensity = light ? 160 : 0;
    this.sky.position.copy(eye);
    this.sky.material.uniforms.time!.value = t;
    for (const [id, av] of this.avatars)
      if (!crew.some((q) => q.id === id && q.zone === "deep")) {
        av.dispose();
        av.root.removeFromParent();
        this.avatars.delete(id);
      }
    for (const q of crew) {
      if (q.id === self || q.zone !== "deep") continue;
      let av = this.avatars.get(q.id);
      if (!av) {
        av = new RemoteAvatar(q.name, q.hue);
        this.avatars.set(q.id, av);
        this.scene.add(av.root);
        av.root.position.set(q.x, q.y, q.z);
      }
      av.root.position.lerp(new T.Vector3(q.x, q.y, q.z), 0.3);
    }
  }
  render(gl: T.WebGLRenderer) {
    const cam = this.camera;
    cam.aspect = gl.domElement.clientWidth / gl.domElement.clientHeight;
    cam.updateProjectionMatrix();
    gl.info.reset();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(this.scene, cam);
  }
}
