import * as THREE from "three";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { checkPlacement } from "../../shared/rules/placement";
import { CABLE, checkWire, maxSpan } from "../../shared/rules/wiring";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { createHoloMaterial } from "../holo/holoMaterial";
import { hangCable } from "../machines/cableGeometry";
import type { Machines } from "../machines/Machines";
import { MachineView } from "../machines/MachineView";
import { MACHINE_ANCHORS } from "../machines/machineLibrary";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { InteractPrompt } from "../systems/Interaction";
import { groundAim } from "../world/groundAim";
import type { Ground } from "../world/streaming/Ground";
import { describeWire, type PoleKind, poleKind, type Target } from "./wirePrompt";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
/** Machines can be picked as cable ends from this far (a span between two towers). */
const PICK_REACH = CABLE.TOWER_SPAN + 6;

/**
 * Running cable by hand: click a machine to start, then a hologram cable follows
 * from its port to the machine under the crosshair, or to a hologram pole on the
 * ground if the player carries pole kits (click places the pole and connects it).
 * Green with length and cost when the server will accept it, red with the reason
 * when not. The line continues from the last pole or generator, so long runs are
 * click, click, click. Right click or Q ends it.
 */
export class WireMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private from: number | null = null;
  /** A span is under way (its first end picked): until then E on a machine opens it instead (playFrame). */
  get midSpan() {
    return this.from !== null;
  }
  private readonly material = createHoloMaterial(OK, { opacity: 0.9 });
  private readonly preview = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
  private ghost: MachineView | null = null;
  private time = 0;
  private rebuildIn = 0;
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly machines: Machines,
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

  /** Start wiring, optionally from a machine already picked (its wrist-menu page). */
  start(from: number | null = null) {
    this.active = true;
    this.from = from;
  }

  stop() {
    this.active = false;
    this.from = null;
    this.prompt = null;
    this.preview.visible = false;
    this.showGhost(null);
  }

  /** The server accepted a cable: continue the line from where it says. */
  connected(end?: number) {
    if (this.active && end !== undefined) this.from = end;
  }

  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    this.time += dt;
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const aimed = this.machines.aim(this.o, this.d, PICK_REACH);
    const inv = this.inventory();
    const from = this.from === null ? undefined : this.machines.placed.get(this.from)?.state;
    if (!from) {
      this.from = null;
      this.preview.visible = false;
      this.showGhost(null);
      const wireable = aimed && MACHINES[aimed.type].maxLinks > 0;
      this.prompt = !aimed
        ? { key: "⚡", label: t("fieldMore.wmAim") }
        : wireable
          ? {
              key: t("fieldUi.keyClick"),
              label: t("fieldMore.wmStart", { name: MACHINES[aimed.type].name, n: inv.cable ?? 0 }),
            }
          : { key: "✕", label: t("fieldMore.wmNoPower", { name: MACHINES[aimed.type].name }) };
      if (aimed && wireable && input.pressed("primary")) {
        this.from = aimed.id;
        this.audio.ui("click");
      }
      return;
    }
    const cables = [...this.machines.cableStates()];
    let target: Target | null = null;
    if (aimed && aimed.id !== from.id)
      target = { kind: "machine", id: aimed.id, type: aimed.type, check: checkWire(from, aimed, cables, inv) };
    else if (poleKind(from, inv)) target = this.poleTarget(from, cables, inv);
    this.machines.port(from.id, this.a);
    if (target?.kind === "machine") this.machines.port(target.id, this.b);
    else if (target?.kind === "pole")
      this.b
        .set(target.x, target.y ?? this.ground.height(target.x, target.z), target.z)
        .add(target.pole === "pole" ? MACHINE_ANCHORS.polePort : MACHINE_ANCHORS.towerPort);
    else this.b.copy(this.o).addScaledVector(this.d, 3).y -= 0.6;
    this.draw(target, maxSpan(from, from));
    this.prompt = describeWire(from.type, target, inv);
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    if (target.kind === "machine") this.net.send({ t: "wire", a: from.id, b: target.id });
    else {
      const tower = target.pole === "power_tower";
      this.net.send({ t: "wirePole", from: from.id, x: target.x, z: target.z, rot: 0, tower });
    }
  }

  /** A new pole where the crosshair meets the ground, checked like a build and like a cable. */
  private poleTarget(
    from: Pick<MachineState, "id" | "type" | "x" | "z">,
    cables: Parameters<typeof checkWire>[2],
    inv: Inventory,
  ): Target {
    const pole = poleKind(from, inv) ?? "pole";
    const at = groundAim(this.camera, this.ground, this.player.pos, this.machines.floors, this.o, this.d);
    const place = checkPlacement(this.world, {
      ...{ type: pole, x: at.x, z: at.z, from: this.player.pos },
      ...{ machines: this.machines.footprints(), felled: this.felled, structures: this.machines.floors },
    });
    const check = checkWire(from, { id: -1, type: pole, x: place.x, z: place.z }, cables, inv);
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    if (!place.ok)
      return { kind: "pole", pole, x: place.x, z: place.z, check: { ...check, ok: false, reason: place.reason } };
    return { kind: "pole", pole, x: place.x, z: place.z, y: place.y, check };
  }

  private draw(target: Target | null, span: number) {
    const loose = Math.hypot(this.a.x - this.b.x, this.a.z - this.b.z);
    const good = target ? target.check.ok : loose <= span;
    this.material.uniforms.uColor!.value.copy(good ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.rebuildIn -= 1 / 60;
    if (this.rebuildIn <= 0) {
      this.rebuildIn = 1 / 30;
      this.preview.geometry.dispose();
      this.preview.geometry = hangCable(
        this.a,
        this.b,
        0.045,
        this.ground,
        this.machines.floors,
        this.machines.sites,
      ).geometry;
    }
    // Already wired: the real cable is there, no need for a red copy over it.
    this.preview.visible = !(target && !target.check.ok && target.check.reason === t("rules.alreadyLinked"));
    this.showGhost(target?.kind === "pole" ? target.pole : null);
    if (this.ghost && target?.kind === "pole") {
      this.ghost.group.position.set(target.x, (target.y ?? this.ground.height(target.x, target.z)) + 0.02, target.z);
      this.ghost.apply({ working: target.check.ok, powered: true, fill: 0, load: 0 }, 1 / 60);
    }
  }

  private showGhost(kind: PoleKind | null) {
    if (this.ghost && this.ghost.type !== kind) {
      this.group.remove(this.ghost.group);
      this.ghost.dispose();
      this.ghost = null;
    }
    if (kind && !this.ghost) {
      this.ghost = new MachineView(kind, this.material, this.material);
      this.group.add(this.ghost.group);
    }
  }
}
