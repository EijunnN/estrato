import * as THREE from "three";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { BELT, portEnd, portTaken } from "../../shared/rules/belts";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { createHoloMaterial } from "../holo/holoMaterial";
import type { Machines } from "../machines/Machines";
import { MachineView } from "../machines/MachineView";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import { groundAim } from "../systems/BuildMode";
import type { InteractPrompt } from "../systems/Interaction";
import type { Ground } from "../world/streaming/Ground";
import type { Belts } from "./Belts";
import { beltGeometry } from "./beltGeometry";
import { layPrompt, startPrompt, takeUpPrompt } from "./beltPrompts";
import {
  aimPort,
  type BeltTarget,
  freePorts,
  layMsg,
  nearestPort,
  type PortRef,
  portKind,
  portTarget,
  supportTarget,
} from "./beltTargets";
import { PortHighlights } from "./PortHighlights";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
/** Machines and belts can be picked from this far; ports are highlighted this far from the player. */
const PICK_REACH = BELT.MAX_SPAN + 6;
const SHOW_PORTS = 40;
/** A support's output port (MACHINES.support.ports). */
const SUPPORT_OUT = 1;

/**
 * Laying conveyor belt by hand: click an output port (cyan beacons) to start,
 * then a hologram belt curves from it to the input port under the crosshair
 * (amber beacons), or to a hologram support on the ground; click lays it (and
 * places the support, then carries on from it). Green with length and cost
 * when the server will accept it, red with the reason when not. E takes up the
 * belt under the crosshair. Right click or Q ends it.
 */
export class BeltMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private from: { id: number; port: number } | null = null;
  private readonly material = createHoloMaterial(OK, { opacity: 0.85 });
  private readonly preview = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
  private readonly beacons = new PortHighlights();
  private ghost: MachineView | null = null;
  private time = 0;
  private rebuildIn = 0;
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly machines: Machines,
    private readonly belts: Belts,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly inventory: () => Inventory,
  ) {
    this.preview.frustumCulled = false;
    this.preview.visible = false;
    this.group.add(this.preview, this.beacons.group);
  }

  /** Start laying belt, optionally from a machine's output port (its wrist-menu page). */
  start(from: number | null = null, port: number | null = null) {
    this.active = true;
    this.from = from !== null && port !== null ? { id: from, port } : null;
  }

  stop() {
    this.active = false;
    this.from = null;
    this.prompt = null;
    this.preview.visible = false;
    this.beacons.hide();
    this.showGhost(null);
  }

  /** The server laid a belt: carry on from the support it ended on, or pick a new start. */
  laid(end?: number) {
    if (this.active) this.from = end === undefined ? null : { id: end, port: SUPPORT_OUT };
  }

  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    this.time += dt;
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const belts = [...this.belts.states()];
    const source = this.source(belts);
    // From an output the belt goes to an input, and the other way round (the server puts it the right way).
    const want = source ? (portKind(source) === "out" ? "in" : "out") : undefined;
    const mouth = aimPort(this.machines.footprints(), this.world, this.o, this.d, want, PICK_REACH);
    const aimed = mouth?.machine ?? this.machines.aim(this.o, this.d, PICK_REACH);
    const p = this.player.pos;
    this.beacons.show(freePorts(this.machines.footprints(), belts, this.world, p.x, p.z, SHOW_PORTS, want), dt);
    if (!aimed && this.takeUp(input)) return;
    if (!source || !want) return this.pickStart(input, aimed, belts);
    const inv = this.inventory();
    let target: BeltTarget | null = null;
    const port = aimed && aimed.id !== source.machine.id ? nearestPort(aimed, this.o, this.d, this.world, want) : null;
    if (aimed && port !== null) target = portTarget(this.world, source, { machine: aimed, port }, belts, inv);
    else if (!aimed && want === "in" && (inv.belt ?? 0) > 0) {
      const at = groundAim(this.camera, this.ground, p, this.o, this.d);
      target = supportTarget(this.world, source, at.x, at.z, belts, inv, p, this.machines.footprints());
    }
    this.draw(source, target);
    this.prompt = layPrompt(source, want, target, aimed, inv);
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    this.net.send(layMsg(source, target));
  }

  /** The start picked so far, if its machine still stands and its port is still free. */
  private source(belts: Parameters<typeof portTaken>[0]): PortRef | null {
    const m = this.from === null ? undefined : this.machines.placed.get(this.from.id)?.state;
    if (!m || !this.from || portTaken(belts, m.id, this.from.port)) this.from = null;
    return m && this.from ? { machine: m, port: this.from.port } : null;
  }

  /** No start yet: point at a free port (either kind) of a machine to begin there. */
  private pickStart(input: Input, aimed: MachineState | null, belts: Parameters<typeof portTaken>[0]) {
    this.preview.visible = false;
    this.showGhost(null);
    const port = aimed ? nearestPort(aimed, this.o, this.d, this.world) : null;
    const taken = !!aimed && port !== null && portTaken(belts, aimed.id, port);
    this.prompt = startPrompt(aimed, port, taken, this.inventory().belt ?? 0);
    if (aimed && port !== null && !taken && input.pressed("primary")) {
      this.from = { id: aimed.id, port };
      this.audio.ui("click");
    }
  }

  /** E on a belt under the crosshair takes it up; true while one is aimed at. */
  private takeUp(input: Input): boolean {
    const b = this.belts.aim(this.o, this.d, PICK_REACH);
    if (!b) return false;
    this.preview.visible = false;
    this.showGhost(null);
    this.prompt = takeUpPrompt(b.cost, b.items.length);
    if (input.pressed("interact")) this.net.send({ t: "unbelt", belt: b.id });
    return true;
  }

  private draw(source: PortRef, target: BeltTarget | null) {
    const good = target?.check.ok ?? false;
    this.material.uniforms.uColor!.value.copy(good ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.rebuildIn -= 1 / 60;
    const path = target?.check.path ?? this.loosePath(source);
    this.preview.visible = !!path;
    if (path && this.rebuildIn <= 0) {
      this.rebuildIn = 1 / 20;
      this.preview.geometry.dispose();
      this.preview.geometry = beltGeometry(path, this.ground);
    }
    this.showGhost(target?.kind === "support" ? target : null);
  }

  /** Nothing to connect to: the belt hangs toward a point a few meters ahead. */
  private loosePath(source: PortRef): BeltPath | null {
    const a = portEnd(source.machine, source.port, this.world);
    if (!a) return null;
    const x = this.o.x + this.d.x * 6;
    const z = this.o.z + this.d.z * 6;
    return Math.hypot(x - a.x, z - a.z) < 1 ? null : this.belts.pathTo(a, x, a.y, z);
  }

  private showGhost(at: { x: number; z: number; rot: number } | null) {
    if (at && !this.ghost) {
      this.ghost = new MachineView("support", this.material, this.material);
      this.group.add(this.ghost.group);
    } else if (!at && this.ghost) {
      this.group.remove(this.ghost.group);
      this.ghost.dispose();
      this.ghost = null;
    }
    if (this.ghost && at) {
      this.ghost.group.position.set(at.x, this.ground.height(at.x, at.z) + 0.02, at.z);
      this.ghost.group.rotation.y = at.rot;
    }
  }
}
