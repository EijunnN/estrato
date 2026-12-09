import * as THREE from "three";
import { MACHINES } from "../../shared/data/machines";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { fluidLookup } from "../../shared/refining/fluidNet";
import type { RouteStyle } from "../../shared/routing/route";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { checkPipe, PIPE, pipeTo } from "../../shared/rules/pipes";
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
import type { Pipes } from "./Pipes";
import { PIPE_R } from "./pipeGeometry";
import { pipePrompt, pipeSupportTarget, type PipeTarget as Target } from "./pipeTargets";

const OK = new THREE.Color("#5dc8ff");
const BAD = new THREE.Color("#ff5040");
/** Machines can be picked as pipe ends from this far. */
const PICK_REACH = PIPE.MAX_SPAN + 6;

/**
 * Laying pipe by hand: click a pump, turbine, tank, refinery or support to start, then a
 * hologram pipe follows to the machine under the crosshair, or to a hologram
 * support on the ground (click places it and goes on from there, so a line
 * forks by starting again at a support). Blue with length and cost when the
 * server will accept it, red with the reason when not. T switches between a
 * curve and square runs with 90° bends. E on a pipe takes it up; right click or Q ends it.
 */
export class PipeMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private from: number | null = null;
  /** How the next pipe runs: T switches. */
  style: RouteStyle = "curve";
  private readonly material = createHoloMaterial(OK, { opacity: 0.85 });
  private readonly preview = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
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
    private readonly pipes: Pipes,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly inventory: () => Inventory,
    private readonly felled: (tree: number) => boolean,
  ) {
    this.preview.frustumCulled = false;
    this.preview.visible = false;
    this.group.add(this.preview);
  }

  /** Start piping, optionally from a machine already picked (its wrist-menu page). */
  start(from: number | null = null) {
    this.active = true;
    this.from = from;
  }

  stop() {
    this.active = false;
    this.from = null;
    this.prompt = null;
    this.preview.visible = false;
    this.showGhost(false);
  }

  /** The server accepted a pipe: carry on from where it says. */
  piped(end?: number) {
    if (this.active && end !== undefined) this.from = end;
  }

  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    if (input.pressed("mark")) {
      this.style = this.style === "straight" ? "curve" : "straight";
      this.audio.ui("click");
    }
    this.time += dt;
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const aimed = this.machines.aim(this.o, this.d, PICK_REACH);
    const inv = this.inventory();
    const from = this.from === null ? undefined : this.machines.placed.get(this.from)?.state;
    if (!from) {
      this.from = null;
      this.draw(null, null);
      if (this.takeUp(input)) return;
      const ok = aimed && MACHINES[aimed.type].pipeLinks > 0;
      this.prompt = !aimed
        ? { key: "💧", label: "Apunta a una bomba, turbina o soporte · E sobre una tubería: quitarla" }
        : ok
          ? { key: "CLIC", label: `Empezar en ${MACHINES[aimed.type].name} · ${inv.pipe ?? 0} tuberías` }
          : { key: "✕", label: `${MACHINES[aimed.type].name}: no lleva tubería` };
      if (aimed && ok && input.pressed("primary")) {
        this.from = aimed.id;
        this.audio.ui("click");
      }
      return;
    }
    const list = [...this.pipes.states()];
    let target: Target | null = null;
    const fluid = this.fluids(list);
    if (aimed && aimed.id !== from.id)
      target = {
        kind: "machine",
        id: aimed.id,
        check: checkPipe(this.world, from, aimed, list, inv, 0, fluid, this.style),
      };
    else if (!aimed) target = this.supportTarget(from, list, inv);
    const ahead = [this.o.x + this.d.x * 5, this.o.z + this.d.z * 5] as const;
    const loose = target?.check.path ?? pipeTo(from, this.world, ahead[0], ahead[1], this.style);
    this.draw(target, loose);
    this.prompt = pipePrompt(from.type, target, inv.pipe ?? 0, this.style);
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    const style = this.style;
    if (target.kind === "machine") this.net.send({ t: "pipe", a: from.id, b: target.id, style });
    else this.net.send({ t: "pipeSupport", from: from.id, x: target.x, z: target.z, style });
  }

  /** What each network carries, so a pipe joining water to gas shows red before the server refuses it. */
  private fluids(list: Parameters<typeof checkPipe>[3]) {
    return fluidLookup(this.machines.footprints(), list);
  }

  /** A new support where the crosshair meets the ground (pipeTargets.ts). */
  private supportTarget(from: MachineState, list: Parameters<typeof checkPipe>[3], inv: Inventory): Target {
    const floors = this.machines.floors;
    const at = groundAim(this.camera, this.ground, this.player.pos, floors);
    const machines = this.machines.footprints();
    const ctx = { world: this.world, player: this.player.pos, machines, floors, felled: this.felled };
    return pipeSupportTarget(from, at, [...list], inv, this.style, { ...ctx, fluid: this.fluids(list) });
  }

  /** E on a pipe under the crosshair takes it up; true while one is aimed at. */
  private takeUp(input: Input): boolean {
    const p = this.pipes.aim(this.o, this.d, 8);
    if (!p) return false;
    this.prompt = { key: "E", label: `Quitar tubería · devuelve ${p.cost} tuberías` };
    if (input.pressed("interact")) this.net.send({ t: "unpipe", pipe: p.id });
    return true;
  }

  private draw(target: Target | null, path: BeltPath | null) {
    this.material.uniforms.uColor!.value.copy(!target || target.check.ok ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    // Already joined: the real pipe is there, no need for a red copy over it.
    this.preview.visible = !!path && !(target && !target.check.ok && target.check.reason === "Ya están conectados");
    this.rebuildIn -= 1 / 60;
    if (path && this.rebuildIn <= 0) {
      this.rebuildIn = 1 / 30;
      const curve = new THREE.CatmullRomCurve3(path.points.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
      this.preview.geometry.dispose();
      this.preview.geometry = new THREE.TubeGeometry(curve, Math.max(8, Math.ceil(path.length * 2)), PIPE_R, 8);
    }
    this.showGhost(target?.kind === "support");
    if (this.ghost && target?.kind === "support") {
      this.ghost.group.position.set(target.x, this.ground.height(target.x, target.z) + 0.02, target.z);
      this.ghost.apply({ working: target.check.ok, powered: true, fill: 0, load: 0 }, 1 / 60);
    }
  }

  private showGhost(on: boolean) {
    if (on && !this.ghost) {
      this.ghost = new MachineView("pipe_support", this.material, this.material);
      this.group.add(this.ghost.group);
    } else if (!on && this.ghost) {
      this.group.remove(this.ghost.group);
      this.ghost.dispose();
      this.ghost = null;
    }
  }
}
