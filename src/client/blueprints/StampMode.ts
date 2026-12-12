import * as THREE from "three";
import type { Blueprint } from "../../shared/blueprints/blueprint";
import { planStamp } from "../../shared/blueprints/plan";
import type { Vec3 } from "../../shared/rules/beltCurve";
import { lockHint, Nudge } from "../build/nudge";
import type { Input } from "../core/Input";
import { hangCable } from "../machines/cableGeometry";
import { MachineView } from "../machines/MachineView";
import { CABLE_PORTS } from "../machines/machineLibrary";
import type { Session } from "../session/Session";
import { structureGeometry } from "../structures/structureLibrary";
import type { WorldScene } from "../world/WorldScene";

type Plan = ReturnType<typeof planStamp>;
export class StampMode {
  readonly group = new THREE.Group();
  readonly nudge = new Nudge(this.group);
  private material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.41, depthWrite: false });
  private views: MachineView[];
  private pieces: THREE.Mesh[];
  private routes = new THREE.Group();
  private rot = 0;
  private drawnRotation = -1;
  private floor = 0;
  private last = "";
  private plan?: Plan;
  private age = 0;
  pending = false;
  constructor(readonly bp: Blueprint) {
    this.views = bp.machines.map((m) => new MachineView(m.type, this.material, this.material, m));
    this.pieces = bp.structures.map((p) => new THREE.Mesh(structureGeometry(p.type), this.material));
    this.group.add(...this.pieces, ...this.views.map((v) => v.group), this.routes);
  }
  update(s: Session, scene: WorldScene, aim: Vec3, input: Input) {
    if (input.pressed("rotate")) this.rot = (this.rot + 1) % 4;
    const step = Number(input.pressed("raise")) - Number(input.pressed("lower")) - input.consumeWheel();
    this.floor = THREE.MathUtils.clamp(this.floor + Math.sign(step), -4, 4);
    const anchor = this.plan && input.pressed("holster") ? { x: this.plan.x, y: aim.y, z: this.plan.z } : aim;
    const pos = this.nudge.update(input, s.player.yaw, anchor, this.bp.structures.length ? 8 : 1);
    const a = { ...pos, rot: this.rot, fine: this.nudge.locked };
    const key = [a.fine, Math.round(a.x * 2), Math.round(a.z * 2), Math.round(a.y * 4), a.rot, this.floor].join("/");
    const click = input.pressed("primary");
    if (!this.plan || key !== this.last || performance.now() > this.age || click) {
      this.last = key;
      this.age = performance.now() + 150;
      const plan = planStamp(
        this.bp,
        a,
        {
          world: scene.world,
          from: s.player.pos,
          tech: s.tech,
          inventory: s.inventory,
          felled: (id) => scene.vegetation.felled.has(id),
          structures: s.structures.all.values(),
          machines: s.machines.footprints(),
        },
        this.floor,
      );
      // Reuse geometry when only the inventory, research or another player's obstruction changes.
      const prev = this.plan;
      if (
        !prev ||
        prev.x !== plan.x ||
        prev.z !== plan.z ||
        prev.y !== plan.y ||
        this.drawnRotation !== this.rot ||
        plan.machines.some((m, i) => m.y !== prev.machines[i]?.y)
      )
        this.draw(plan);
      this.material.color.set(plan.reason ? 0xff4739 : 0x3cfaff);
      this.plan = plan;
    }
    if (click && !this.plan.reason && !this.pending) {
      this.pending = true;
      s.net.send({ t: "bp_stamp", id: this.bp.id, ...this.plan.request });
    }
    this.nudge.show(this.plan);
    if (this.nudge.locked) return (this.plan.reason ? `${this.plan.reason} · ` : "") + lockHint;
    return `${this.plan.reason ?? `Estampar · ${this.bp.name}`} · R ${this.rot * 90}° · Rueda piso ${this.floor} · Clic der. salir`;
  }
  private clear() {
    this.routes.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.routes.clear();
  }
  private draw(plan: Plan) {
    this.clear();
    this.drawnRotation = this.rot;
    const put = (o: THREE.Object3D, p: Vec3 & { rot: number }) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.y = p.rot;
    };
    this.pieces.forEach((o, i) => {
      put(o, plan.structures[i]!);
    });
    this.views.forEach((v, i) => {
      put(v.group, plan.machines[i]!);
    });
    for (const path of plan.paths) {
      const pts = path.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(pts);
      this.routes.add(
        new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(64, pts.length * 2), 0.16, 6), this.material),
      );
    }
    const port = (id: number) =>
      this.views[id]!.group.localToWorld(CABLE_PORTS[this.bp.machines[id]!.type]?.clone() ?? new THREE.Vector3());
    for (const { a, b } of plan.cables)
      this.routes.add(new THREE.Mesh(hangCable(port(a), port(b), 0.06), this.material));
  }
  dispose() {
    this.clear();
    this.nudge.dispose();
    this.material.dispose();
    for (const v of this.views) v.dispose();
  }
}
