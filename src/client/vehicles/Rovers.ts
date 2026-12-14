import * as T from "three";
import { t as say } from "../../shared/i18n/t";
import { hoverSurface, isHover } from "../../shared/vehicles/hover";
import { type RoverState, SEAT } from "../../shared/vehicles/rover";
import { height, type Road, surface } from "../../shared/vehicles/roverPhysics";
import type { Input } from "../core/Input";
import type { HoloMenu } from "../holo/HoloMenu";
import type { Machines } from "../machines/Machines";
import type { RemotePlayers } from "../remote/RemotePlayers";
import type { ToolDeps } from "../session/tools";
import { groundAim } from "../world/groundAim";
import { Drive } from "./drive";
import { HoverView, type VehicleView, vehicleView } from "./HoverView";
import { RoverFx } from "./RoverFx";
import { Headlights, RoverView } from "./RoverView";

// The prompt's subtitle: its trunk and what powers it, and (when free) that X dismantles it.
const TRUNK = [
  ["fieldUi.rvTrunkFuel", "fieldUi.rvTrunkFuelX"],
  ["fieldUi.rvTrunkCharge", "fieldUi.rvTrunkChargeX"],
] as const;

export class Rovers {
  readonly all = new Map<number, RoverState>();
  private views = new Map<number, VehicleView>();
  private lights: Headlights[] = [];
  private fx: RoverFx;
  private drive: Drive;
  private ghostMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false });
  private ghosts = { rover: new RoverView(0, this.ghostMat), hover: new HoverView(0, this.ghostMat) };
  kind: "rover" | "hover" = "rover";
  private yaw = 0;
  driving: RoverState | null = null;
  private get ghost() {
    return this.ghosts[this.kind];
  }
  get active() {
    return this.ghost.group.visible;
  }
  start(kind: "rover" | "hover" = "rover") {
    this.stop();
    this.kind = kind;
    this.yaw = this.d.player.yaw;
    this.ghost.group.visible = true;
  }
  stop() {
    for (const g of Object.values(this.ghosts)) g.group.visible = false;
  }
  constructor(
    private d: ToolDeps,
    private machines: Machines,
  ) {
    const { stage, net, welcome } = d;

    this.fx = new RoverFx(d);
    this.drive = new Drive(d);
    stage.add(this.ghosts.rover.group, this.ghosts.hover.group);
    this.stop();
    this.receive(welcome?.rovers ?? []);
    net.on("rovers", (m) => this.receive(m.list));
    net.on("rover_remove", ({ id }) => {
      this.views.get(id)?.group.removeFromParent();
      this.views.delete(id);
      this.all.delete(id);
    });
    net.on("rover_horn", ({ id }) => {
      const r = this.all.get(id);
      if (r) for (const f of [310, 392]) d.audio.tone(f, 0.38, 0.12, "sawtooth", r);
    });
    net.on("rover_result", ({ reason, correction, exit }) => {
      if (reason && !correction) this.drive.exiting = false;
      if (reason) d.toast(reason, "#ffb251");
      if (correction && this.driving?.id === correction.id) Object.assign(this.driving, correction);
      if (exit) d.player.spawn(exit.x, exit.z, d.player.yaw, exit.y);
    });
  }
  private receive(list: RoverState[]) {
    for (const r of list) {
      if (!this.views.has(r.id)) {
        const v = vehicleView(r);
        v.group.visible = false;
        this.views.set(r.id, v);
        this.d.stage.add(v.group);
      }
      if (this.driving?.id === r.id) {
        if (r.driver === this.d.welcome?.id) {
          const { fuel, fuelMJ, lights, trunk } = r;
          Object.assign(this.driving, { fuel, fuelMJ, lights, trunk });
          continue;
        }
        this.drive.reset();
        this.driving = null;
      }
      if (r.driver === this.d.welcome?.id) this.driving = r;
      this.all.set(r.id, r);
    }
  }
  private road(): Road {
    const { scene } = this.d;
    return {
      world: scene.world,
      structures: this.machines.floors.filter(
        (s) => Math.abs(s.x - this.d.player.pos.x) < 55 && Math.abs(s.z - this.d.player.pos.z) < 55,
      ),
      machines: [...this.machines.footprints()].filter(
        (m) => Math.abs(m.x - this.d.player.pos.x) < 32 && Math.abs(m.z - this.d.player.pos.z) < 32,
      ),
      rovers: [...this.all.values()],
      felled: (id) => scene.vegetation.felled.has(id),
    };
  }
  place(input: Input) {
    const { camera, scene, player, net, inventory } = this.d;
    const hover = this.kind === "hover";
    if (input.pressed("secondary") || !inventory()[this.kind]) {
      this.stop();
      return null;
    }
    if (input.pressed("rotate")) this.yaw += Math.PI / 4;
    const yaw = this.yaw,
      d = this.road();
    const { x, z } = groundAim(camera, scene.ground, player.pos, d.structures);
    const y = height(d, x, z, player.pos.y);
    const g = hover ? hoverSurface(d, { id: 0, x, y: y + 0.9, z, yaw }) : surface(d, { id: 0, x, y, z, yaw });
    this.ghost.group.position.set(x, g.y, z);
    this.ghost.group.rotation.set(g.pitch, yaw, g.roll, "YXZ");
    this.ghostMat.color.set(g.reason ? 0xff4433 : 0x22eeff);
    if (!g.reason && input.pressed("primary")) {
      net.send({ t: "rover_place", x, z, yaw, ...(hover ? { kind: "hover" as const } : {}) });
      this.stop();
    }
    return { key: "R", label: g.reason ?? say("fieldUi.rvPlace", { name: hover ? "Hover" : "Rover" }) };
  }
  offer(o: T.Vector3, d: T.Vector3, input: Input, menu: HoloMenu) {
    const ray = new T.Raycaster(o, d, 0, 6);
    let nearest = Infinity,
      hit: RoverState | undefined;
    for (const [id, v] of this.views) {
      if (o.distanceTo(v.group.position) > 6) continue;
      const t = ray.intersectObject(v.group)[0]?.distance;
      if (t < nearest) {
        nearest = t;
        hit = this.all.get(id);
      }
    }
    if (!hit) return null;
    const { driver, id } = hit,
      free = driver === null;
    if (input.pressed("inspect") && !hit.speed) menu.openMachine(-id);
    else if (free && input.pressed("interact")) this.d.net.send({ t: "rover_board", id });
    else if (free && input.pressed("dismantle")) this.d.net.send({ t: "rover_pickup", id });
    return {
      key: free ? "E" : "F",
      label: free
        ? say(isHover(hit) ? "fieldUi.rvDriveHover" : "fieldUi.rvDriveRover")
        : say("fieldUi.rvPilot", { name: this.d.who(driver)?.name ?? "" }),
      subtitle: hit.speed ? say("fieldUi.rvMoving") : say(TRUNK[isHover(hit) ? 1 : 0][free ? 1 : 0]),
    };
  }
  update(input: Input, dt: number, menu: HoloMenu) {
    if (!this.all.size) {
      for (const pair of this.lights) pair.attach();
      this.fx.idle(dt);
      return;
    }
    const road = this.road();
    if (this.driving) this.drive.update(this.driving, road, input, dt, menu);
    const lit: RoverState[] = [];
    for (const [id, r] of this.all) {
      const v = this.views.get(id)!,
        dist = this.d.player.pos.distanceTo(v.group.position);
      v.update(r, dt, r === this.driving, dist < 40 ? road : undefined);
      if (r.lights && dist < 80) lit.push(r);
    }
    // Two nearby drivers can light the same road without allocating two lights per parked kit.
    const dist = (r: RoverState) => Math.hypot(r.x - this.d.player.pos.x, r.z - this.d.player.pos.z);
    lit.sort((a, b) => dist(a) - dist(b));
    while (this.lights.length < Math.min(2, lit.length)) this.lights.push(new Headlights(this.d.stage));
    for (const [i, pair] of this.lights.entries()) pair.attach(this.views.get(lit[i]?.id));
    this.fx.update(dt, road);
  }
  seat(remotes: RemotePlayers) {
    for (const [id, r] of this.all) {
      if (r.driver === null) continue;
      const root = remotes.get(r.driver)?.avatar.root;
      if (!root) continue;
      const v = this.views.get(id)!,
        g = v.group;
      root.position
        .copy(v instanceof HoverView ? v.seat : SEAT)
        .applyQuaternion(g.quaternion)
        .add(g.position);
      root.quaternion.copy(g.quaternion);
    }
  }
}
