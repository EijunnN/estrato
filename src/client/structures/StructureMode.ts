import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { BUILD_REACH } from "../../shared/data/machines";
import {
  isUpright,
  STRUCTURE_FOR_ITEM,
  STRUCTURES,
  type StructureState,
  type StructureType,
} from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import { Detents } from "../audio/feel/cues";
import { StructureLock } from "../build/structureAim";
import type { Input } from "../core/Input";
import { createHoloMaterial } from "../holo/holoMaterial";
import type { Machines } from "../machines/Machines";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { InteractPrompt } from "../systems/Interaction";
import { groundAim } from "../world/groundAim";
import type { Ground } from "../world/streaming/Ground";
import type { Vegetation } from "../world/vegetation/Vegetation";
import type { Structures } from "./Structures";
import { structureGeometry } from "./structureLibrary";
import { ZoopRow } from "./zoop/ZoopRow";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
/** Seconds X must be held to take a piece down. */
const HOLD = 0.35;

export class StructureMode {
  type: StructureType | null = null;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private detents = new Detents();
  readonly nudge = new StructureLock(this.group);
  private readonly material = createHoloMaterial(OK, { opacity: 0.8 });
  private readonly doom = createHoloMaterial(BAD, { opacity: 0.55 });
  private readonly ghost = new THREE.Mesh(undefined, this.material);
  private readonly marked = new THREE.Mesh(undefined, this.doom);
  private readonly row: ZoopRow;
  item: ItemId | null = null;
  private rot = 0;
  private time = 0;
  private held = 0;
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly structures: Structures,
    private readonly machines: Machines,
    private readonly vegetation: Vegetation,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly inventory: () => Inventory,
  ) {
    this.marked.scale.setScalar(1.015);
    this.row = new ZoopRow(world);
    this.group.add(this.ghost, this.marked, this.row.group);
    this.group.visible = false;
  }

  get active() {
    return this.type !== null;
  }

  start(item: ItemId) {
    const type = STRUCTURE_FOR_ITEM[item];
    if (!type) return;
    this.item = item;
    this.type = type;
    this.ghost.geometry = structureGeometry(type);
    this.group.visible = true;
  }

  stop() {
    this.nudge.reset();
    this.type = null;
    this.item = null;
    this.prompt = null;
    this.row.cancel();
    this.group.visible = false;
  }

  update(input: Input, dt: number) {
    const next = this.item && !this.row.anchor && this.nudge.variant(input, this.item, this.inventory());
    if (next) this.start(next);
    const { type, item } = this;
    if (!type || !item) return;
    if (input.pressed("secondary")) return this.row.anchor ? this.row.cancel() : this.stop();
    this.time += dt;
    if (input.pressed("rotate")) this.rot += Math.PI / 2;
    const wheel = input.consumeWheel();
    if (wheel) this.rot += Math.sign(wheel) * (Math.PI / 2);
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const hit = this.structures.aim(this.o, this.d, BUILD_REACH);
    if (input.pressed("zoop")) {
      this.nudge.reset();
      this.row.toggle();
      this.audio.ui("click");
    }
    const raw = hit ?? groundAim(this.camera, this.ground, this.player.pos, this.machines.floors, this.o, this.d);
    if (this.row.anchor) return this.rowFrame(input, type, item, raw);
    const { p, swap, aim } = this.nudge.resolve(this.world, input, this.player.yaw, this.row.enabled, hit?.piece, {
      type,
      x: raw.x,
      y: raw.y,
      z: raw.z,
      rot: this.rot,
      from: this.player.pos,
      structures: this.structures.all.values(),
      machines: this.machines.footprints(),
      felled: (id) => this.vegetation.felled.has(id),
    });
    const have = (this.inventory()[item] ?? 0) > 0;
    this.ghost.visible = have;
    this.ghost.position.set(p.x, p.y + 0.01, p.z);
    this.ghost.rotation.y = p.rot;
    this.detents.update(this.audio, input, this.nudge.locked, p.ok ? [p.x, p.y, p.z].join() : "", !!next);
    this.nudge.show(p);
    this.ghost.scale.setScalar(swap ? 1.008 : 1);
    for (const m of [this.material, this.doom]) m.uniforms.uTime!.value = this.time;
    this.material.uniforms.uColor!.value.set(swap ? 0xffb539 : p.ok ? OK : BAD);
    this.dismantle(input, dt, hit?.piece ?? null);
    const name = ITEMS[item].name;
    const target = hit ? STRUCTURES[hit.piece.type].name.toLowerCase() : null;
    const mode = t(this.row.enabled ? "prompts.modeSingle" : "prompts.modeRow");
    const x = (target ? t("prompts.structHold", { target }) : "") + t("prompts.structMode", { mode });
    const place = t(this.row.enabled ? "prompts.structRowStart" : "prompts.structPlace", { name });
    const gone = target ? t("prompts.structDismantle", { target }) : t("prompts.structNone", { name });
    if (!have) this.prompt = { key: "X", label: gone };
    else if (p.ok) this.prompt = { key: t("prompts.keyClick"), label: t("prompts.structRotate", { place, x }) };
    else this.prompt = { key: "✕", label: t("prompts.structFail", { reason: p.reason ?? "", x }) };
    if (swap && have) this.prompt.label = t("prompts.structSwap", { old: ITEMS[swap.type].name, name });
    if (type === "stairs" && !this.nudge.locked) this.prompt.subtitle = this.nudge.stairHint();
    else if (!this.row.enabled) this.prompt.subtitle = this.nudge.hint;
    if (input.pressed("primary") && have) {
      if (swap) return this.net.send({ t: "structure_swap", id: swap.id, type });
      if (p.ok && this.row.enabled) this.row.anchor = { x: p.x, y: p.y, z: p.z, rot: p.rot };
      else if (p.ok && type === "stairs")
        this.net.send({ t: "structure", type, x: p.x, y: p.y, z: p.z, rot: p.rot, exact: true });
      else if (p.ok)
        this.net.send({ t: "structure", type, x: aim.x, y: aim.y, z: aim.z, rot: aim.rot, exact: this.nudge.locked });
      this.audio.ui(p.ok ? "click" : "error");
    }
  }

  private rowFrame(input: Input, type: StructureType, item: ItemId, aim: { x: number; y: number; z: number }) {
    this.ghost.visible = false;
    this.marked.visible = false;
    const plan = this.row.show(
      type,
      structureGeometry(type),
      aim,
      isUpright(type) && this.d.y > 0.3,
      {
        ...{ from: this.player.pos, structures: this.structures.all.values(), machines: this.machines.footprints() },
        ...{ felled: (id: number) => this.vegetation.felled.has(id), inventory: this.inventory() },
      },
      this.time,
    );
    const stop = plan.pieces[plan.ok]?.at;
    const why = stop && !stop.ok ? stop.reason : "";
    this.prompt = plan.ok
      ? {
          key: t("prompts.keyClick"),
          label: t("prompts.rowPlace", { n: plan.ok, name: ITEMS[item].name, why: why && ` (${why})` }),
        }
      : { key: "✕", label: t("prompts.rowStop", { why: why || t("prompts.rowNothing") }) };
    if (!input.pressed("primary")) return;
    if (plan.ok) this.net.send({ t: "structure_zoop", type, pieces: plan.aims.slice(0, plan.ok) });
    this.audio.ui(plan.ok ? "click" : "error");
    if (plan.ok) this.row.cancel();
  }

  private dismantle(input: Input, dt: number, piece: StructureState | null) {
    this.marked.visible = !!piece && input.down("dismantle");
    if (!piece || !input.down("dismantle")) {
      this.held = 0;
      return;
    }
    this.marked.geometry = structureGeometry(piece.type);
    this.marked.position.set(piece.x, piece.y, piece.z);
    this.marked.rotation.y = piece.rot;
    this.held += dt;
    if (this.held < HOLD) return;
    this.held = Number.NEGATIVE_INFINITY; // once per hold
    this.net.send({ t: "unstructure", id: piece.id });
  }
}
