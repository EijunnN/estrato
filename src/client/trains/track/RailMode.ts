import * as THREE from "three";
import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { Inventory, MachineState } from "../../../shared/net/protocol";
import { checkPlacement } from "../../../shared/rules/placement";
import { RAIL, type RailPath, railEnd } from "../../../shared/trains/railCurve";
import { checkRail, pillarProbe, type RailCheck } from "../../../shared/trains/rails";
import type { WorldGen } from "../../../shared/world/worldgen";
import type { Audio } from "../../audio/Audio";
import type { Input } from "../../core/Input";
import { createHoloMaterial } from "../../holo/holoMaterial";
import type { Machines } from "../../machines/Machines";
import { MachineView } from "../../machines/MachineView";
import type { NetClient } from "../../net/NetClient";
import type { PlayerController } from "../../player/PlayerController";
import type { InteractPrompt } from "../../systems/Interaction";
import { groundAim } from "../../world/groundAim";
import type { Ground } from "../../world/streaming/Ground";
import type { RailTrack } from "./RailTrack";
import { trackGeometry } from "./railGeometry";
import { describe, type Target } from "./railPrompt";

const OK = new THREE.Color("#5dc8ff");
const BAD = new THREE.Color("#ff5040");
const PICK_REACH = RAIL.MAX_SPAN + 8; // stations and pillars can be picked from this far
const HOLD = 0.45; // X must be held this long to take a rail up
/**
 * Laying railway track by hand: click a station or pillar to start, then a hologram track follows to the station or
 * pillar under the crosshair, or to a hologram pillar on the ground or the water (click places it and goes on from
 * there; a second rail on a pillar's side makes a switch). Blue with its length and cost when the server will accept
 * it, red with the reason when not. Holding X over a rail takes it up; right click ends the mode.
 */
export class RailMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private from: number | null = null;
  /** A span is under way (its first end picked): until then E on a machine opens it instead (playFrame). */
  get midSpan() {
    return this.from !== null;
  }
  private readonly material = createHoloMaterial(OK, { opacity: 0.8 });
  private readonly doom = createHoloMaterial(BAD, { opacity: 0.6 });
  private readonly preview = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
  private readonly marked = new THREE.Mesh(new THREE.BufferGeometry(), this.doom);
  private markedId = -1;
  private ghost: MachineView | null = null;
  private time = 0;
  private held = 0;
  private rebuildIn = 0;
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly machines: Machines,
    private readonly track: RailTrack,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly inventory: () => Inventory,
    private readonly felled: (tree: number) => boolean,
  ) {
    for (const m of [this.preview, this.marked]) Object.assign(m, { frustumCulled: false, visible: false });
    this.marked.position.y = 0.03;
    this.group.add(this.preview, this.marked);
  }

  /** Start laying track, optionally from a station or pillar already picked. */
  start(from: number | null = null) {
    this.active = true;
    this.from = from;
  }

  stop() {
    this.active = false;
    this.from = null;
    this.prompt = null;
    this.preview.visible = this.marked.visible = false;
    this.showGhost(false);
  }

  /** The server laid a rail: carry on from where it says. */
  laid(end?: number) {
    if (this.active && end !== undefined) this.from = end;
  }

  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    this.time += dt;
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    if (this.takeUp(input, dt)) return;
    const aimed = this.machines.aim(this.o, this.d, PICK_REACH);
    const inv = this.inventory();
    const from = this.from === null ? undefined : this.machines.placed.get(this.from)?.state;
    if (!from) {
      this.from = null;
      this.draw(null, null);
      const nm = aimed ? MACHINES[aimed.type].name : "";
      const ok = aimed && (aimed.type === "train_station" || aimed.type === "rail_pillar");
      this.prompt = !aimed
        ? { key: "🛤", label: t("fieldUi.trAim") }
        : ok
          ? { key: t("fieldUi.keyClick"), label: t("fieldUi.trStart", { name: nm, n: inv.rail ?? 0 }) }
          : { key: "✕", label: t("fieldUi.trNoTrack", { name: nm }) };
      if (aimed && ok && input.pressed("primary")) {
        this.from = aimed.id;
        this.audio.ui("click");
      }
      return;
    }
    const rails = [...this.track.states()];
    let target: Target | null = null;
    if (aimed && aimed.id !== from.id)
      target = { kind: "machine", id: aimed.id, check: checkRail(this.world, from, aimed, rails, inv) };
    else if (!aimed) target = this.pillarTarget(from, rails, inv);
    this.draw(target, target?.check.path ?? null);
    this.prompt = describe(from, target, inv.rail ?? 0);
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    if (target.kind === "machine") this.net.send({ t: "rail", a: from.id, b: target.id });
    else this.net.send({ t: "railPillar", from: from.id, x: target.at.x, z: target.at.z });
  }

  /** A new pillar where the crosshair meets the ground or the water, checked like a build and like a rail. */
  private pillarTarget(from: MachineState, rails: Parameters<typeof checkRail>[3], inv: Inventory): Target {
    const floors = this.machines.floors;
    const at = groundAim(this.camera, this.ground, this.player.pos, floors);
    const place = checkPlacement(this.world, {
      ...{ type: "rail_pillar", x: at.x, z: at.z, from: this.player.pos },
      ...{ machines: this.machines.footprints(), felled: this.felled, structures: floors },
    });
    const probe = { ...pillarProbe(this.world, from, place.x, place.z, place.ok ? place.y : undefined), node: null };
    const check = checkRail(this.world, from, probe, rails, inv, 1);
    const blocked: RailCheck = place.ok ? check : { ...check, ok: false, reason: place.reason };
    return { kind: "pillar", at: { ...probe } as MachineState, check: blocked };
  }

  /** Holding X over a rail marks it red and, after a moment, asks the server to take it up; true while one is aimed. */
  private takeUp(input: Input, dt: number): boolean {
    const r = input.down("dismantle") ? this.track.aim(this.o, this.d, 30) : null;
    this.marked.visible = !!r;
    if (!r) {
      this.held = 0;
      return false;
    }
    if (this.markedId !== r.id) {
      this.markedId = r.id;
      this.marked.geometry.dispose();
      this.marked.geometry = trackGeometry(this.track.path(r));
    }
    this.preview.visible = false;
    this.showGhost(false);
    this.prompt = { key: "X", label: t("fieldUi.trRemove", { n: r.cost }) };
    this.held += dt;
    if (this.held >= HOLD) {
      this.held = Number.NEGATIVE_INFINITY; // once per hold
      this.net.send({ t: "unrail", rail: r.id });
    }
    return true;
  }

  private draw(target: Target | null, path: RailPath | null) {
    const ok = !target || target.check.ok;
    this.material.uniforms.uColor!.value.copy(ok ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.preview.visible = !!path && !(target && !target.check.ok && target.check.reason === t("rules.alreadyJoined"));
    this.rebuildIn -= 1 / 60;
    if (path && this.rebuildIn <= 0) {
      this.rebuildIn = 1 / 30;
      this.preview.geometry.dispose();
      this.preview.geometry = trackGeometry(path);
    }
    this.showGhost(target?.kind === "pillar");
    if (this.ghost && target?.kind === "pillar") {
      const at = target.at;
      const end = railEnd(at, 0, this.world);
      this.ghost.group.position.set(at.x, end.y - RAIL.Y, at.z);
      this.ghost.group.rotation.y = at.rot;
      this.ghost.apply({ working: target.check.ok, powered: true, fill: 0, load: 0 }, 1 / 60);
    }
  }

  private showGhost(on: boolean) {
    if (on && !this.ghost) {
      this.ghost = new MachineView("rail_pillar", this.material, this.material);
      this.group.add(this.ghost.group);
    } else if (!on && this.ghost) {
      this.group.remove(this.ghost.group);
      this.ghost.dispose();
      this.ghost = null;
    }
  }
}
