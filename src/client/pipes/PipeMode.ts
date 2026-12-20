import * as THREE from "three";
import { type Grade, limit, outlets, pipeItem, pipeRadius } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState, PipeState } from "../../shared/net/protocol";
import { fluidLookup } from "../../shared/refining/fluidNet";
import type { RouteStyle } from "../../shared/routing/route";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { checkPipe, PIPE, pipeTo } from "../../shared/rules/pipes";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { SupportHeight } from "../elevation/SupportHeight";
import { createHoloMaterial } from "../holo/holoMaterial";
import type { Machines } from "../machines/Machines";
import { MachineView } from "../machines/MachineView";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { InteractPrompt } from "../systems/Interaction";
import { groundAim } from "../world/groundAim";
import type { Ground } from "../world/streaming/Ground";
import type { Pipes } from "./Pipes";
import { pipePrompt, pipeSupportTarget, stacksPipe, startPipePrompt, type PipeTarget as Target } from "./pipeTargets";
import { PortAim } from "./ports/PortAim";
import { takeUp } from "./ports/takeUp";

const OK = new THREE.Color("#5dc8ff");
const BAD = new THREE.Color("#ff5040");
const PICK_REACH = PIPE.MAX_SPAN + 6;
/** Build spans, branch at supports or upgrade a line in place. */
export class PipeMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private readonly ports = new PortAim();
  private aSlot?: number;
  private from: number | null = null;
  get midSpan() {
    return this.from !== null;
  }
  style: RouteStyle = "curve";
  readonly height = new SupportHeight();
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
    this.group.add(this.preview, this.ports.group);
  }
  grade: Grade = 1;
  start(from: number | null = null, grade: Grade = 1) {
    this.grade = grade;
    this.active = true;
    this.from = from;
    this.aSlot = undefined;
  }
  stop() {
    this.active = false;
    this.ports.group.visible = false;
    this.from = null;
    this.prompt = null;
    this.preview.visible = false;
    this.showGhost(false);
  }
  piped(end?: number) {
    if (!this.active || end === undefined) return;
    const m = this.machines.placed.get(end)?.state;
    this.start(m && outlets(m.type).length > 1 ? null : end, this.grade);
  }
  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    if (input.pressed("mark")) {
      this.style = this.style === "straight" ? "curve" : "straight";
      this.audio.ui("click");
    }
    if (this.height.update(input)) this.audio.ui("click");
    this.time += dt;
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const list = [...this.pipes.states()];
    this.ports.group.visible = true;
    const { aimed, slot, busy } = this.ports.update(this.world, this.machines, this.o, this.d, PICK_REACH, list);
    const inv = this.inventory();
    const subtitle = `Mk.${this.grade} · ${limit(this.grade) * 60} L/min`;
    const from = this.from === null ? undefined : this.machines.placed.get(this.from)?.state;
    if (!from) {
      this.from = null;
      this.draw(null, null);
      if (slot === undefined && takeUp(this, input, this.pipes.aim(this.o, this.d, 8), this.net)) return;
      if (busy) {
        this.prompt = { key: "✕", label: t("rules.pipeOccupied") };
        return;
      }
      const { prompt, ok } = startPipePrompt(aimed, inv[pipeItem(this.grade)] ?? 0);
      this.prompt = { ...prompt, subtitle };
      if (aimed && ok && input.pressed("primary")) {
        this.from = aimed.id;
        this.aSlot = slot;
        this.audio.ui("click");
      }
      return;
    }

    let target: Target | null = null;
    const on = stacksPipe(aimed, from, list, this.height.rise) ? aimed : null;
    if (aimed && aimed.id !== from.id && !on)
      target = {
        kind: "machine",
        id: aimed.id,
        check: checkPipe(this.world, from, aimed, list, inv, 0, this.fluids(list), this.style, this.grade, {
          aSlot: this.aSlot,
          bSlot: slot,
        }),
      };
    else if (!aimed || on) target = this.supportTarget(from, list, inv, on);
    const ahead = [this.o.x + this.d.x * 5, this.o.z + this.d.z * 5] as const;
    const loose = target?.check.path ?? pipeTo(from, this.world, ahead[0], ahead[1], this.style, this.aSlot);
    this.draw(target, loose);
    this.prompt = pipePrompt(from.type, target, inv[pipeItem(this.grade)] ?? 0, this.style);
    this.prompt.subtitle = subtitle;
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    const info = { style: this.style, grade: this.grade, ...target.check.slots };
    if (target.kind === "machine") this.net.send({ t: "pipe", a: from.id, b: target.id, ...info });
    else {
      const lift = target.on !== undefined ? { on: target.on } : target.rise > 0 ? { rise: target.rise } : {};
      this.net.send({ t: "pipeSupport", from: from.id, x: target.x, z: target.z, ...info, ...lift });
    }
  }
  private fluids(list: Parameters<typeof checkPipe>[3]) {
    return fluidLookup(this.machines.footprints(), list);
  }
  private supportTarget(from: MachineState, list: PipeState[], inv: Inventory, on: MachineState | null): Target {
    const floors = this.machines.floors;
    const at = groundAim(this.camera, this.ground, this.player.pos, floors);
    const machines = this.machines.footprints();
    const ctx = { world: this.world, player: this.player.pos, machines, floors, felled: this.felled };
    const lift = { rise: this.height.rise, on };
    const ground = { ...ctx, fluid: this.fluids(list) };
    return pipeSupportTarget(from, at, list, inv, this.style, ground, lift, this.grade, this.aSlot);
  }
  private draw(target: Target | null, path: BeltPath | null) {
    this.material.uniforms.uColor!.value.copy(!target || target.check.ok ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.preview.visible = !!path && !(target && !target.check.ok && target.check.reason === t("rules.alreadyLinked"));
    this.rebuildIn -= 1 / 60;
    if (path && this.rebuildIn <= 0) {
      this.rebuildIn = 1 / 30;
      const curve = new THREE.CatmullRomCurve3(path.points.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
      this.preview.geometry.dispose();
      this.preview.geometry = new THREE.TubeGeometry(
        curve,
        Math.max(8, Math.ceil(path.length * 2)),
        pipeRadius(this.grade),
        8,
      );
    }
    this.showGhost(target?.kind === "support");
    if (this.ghost && target?.kind === "support") {
      this.ghost.group.position.set(target.x, target.y + 0.02, target.z);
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
