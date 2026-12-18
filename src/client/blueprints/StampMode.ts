import * as THREE from "three";
import type { Blueprint } from "../../shared/blueprints/blueprint";
import { planStamp } from "../../shared/blueprints/plan";
import { t } from "../../shared/i18n/t";
import { coveringTower } from "../../shared/robots/robots";
import type { Vec3 } from "../../shared/rules/beltCurve";
import { Detents } from "../audio/feel/cues";
import { lockHint, Nudge } from "../build/nudge";
import type { Input } from "../core/Input";
import { hangCable } from "../machines/cableGeometry";
import { MachineView } from "../machines/MachineView";
import { CABLE_PORTS } from "../machines/machineLibrary";
import { bodyOf } from "../machines/shape/body";
import type { Session } from "../session/Session";
import { structureGeometry } from "../structures/structureLibrary";
import { CableSites } from "../wires/CableSites";
import type { WorldScene } from "../world/WorldScene";

type Plan = ReturnType<typeof planStamp>;
export class StampMode {
  readonly group = new THREE.Group();
  private detents = new Detents();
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
  /** F: hand the stamp to the mini-drones of the roboport covering the spot (on its own when items are missing). */
  private robots = false;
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
          blocked: s.belts.obstruction(),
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
        this.draw(plan, scene, s);
      this.plan = plan;
    }
    if (input.pressed("inspect")) this.robots = !this.robots;
    const lacks = !!this.plan.reason?.startsWith(t("build.missingItems", { list: "" }));
    const tower = coveringTower(s.machines.footprints(), this.plan.x, this.plan.z);
    const bots = !!tower && (this.robots || lacks) && (lacks || !this.plan.reason);
    const reason = bots ? undefined : this.plan.reason;
    this.material.color.set(reason ? 0xff4739 : bots ? 0xffc04a : 0x3cfaff);
    if (click && !reason && !this.pending) {
      this.pending = true;
      s.net.send({ t: "bp_stamp", id: this.bp.id, ...this.plan.request, ...(bots ? { robots: true } : {}) });
    }
    this.detents.update(s.audio, input, this.nudge.locked);
    this.nudge.show(this.plan);
    if (this.nudge.locked) return (reason ? `${reason} · ` : "") + lockHint();
    const what = reason ?? t(bots ? "fieldMore.smStampBots" : "fieldMore.smStamp", { name: this.bp.name });
    const f = tower ? ` · ${t(bots ? "fieldMore.smBotsOn" : "fieldMore.smBotsOff")}` : "";
    return t("fieldMore.smTail", { what, rot: this.rot * 90, f, floor: this.floor });
  }
  private clear() {
    this.routes.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.routes.clear();
  }
  private draw(plan: Plan, scene: WorldScene, s: Session) {
    this.clear();
    this.drawnRotation = this.rot;
    const put = (o: THREE.Object3D, p: Vec3 & { rot: number }) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.y = p.rot;
    };
    this.pieces.forEach((o, i) => {
      put(o, plan.structures[i]!);
    });
    const sites = new CableSites(s.machines.sites);
    this.views.forEach((v, i) => {
      const m = plan.machines[i]!;
      put(v.group, m);
      if (plan.cables.length) sites.add({ id: i, x: m.x, z: m.z, rot: m.rot }, m.y, bodyOf([...v.meshes.values()]));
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
    const floors = [...s.machines.floors, ...plan.structures];
    for (const { a, b } of plan.cables)
      this.routes.add(
        new THREE.Mesh(hangCable(port(a), port(b), 0.06, scene.ground, floors, sites).geometry, this.material),
      );
  }
  dispose() {
    this.clear();
    this.nudge.dispose();
    this.material.dispose();
    for (const v of this.views) v.dispose();
  }
}
