import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM, type MachineType } from "../../shared/data/machines";
import { LIFT, type LiftFloors } from "../../shared/data/ports";
import { geothermalKW } from "../../shared/grid/electric";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import { machineGroundY } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import { Detents } from "../audio/feel/cues";
import type { Belts } from "../belts/Belts";
import { AlignmentGuides } from "../build/AlignmentGuides";
import { MachineLock, placement } from "../build/machineAim";
import type { Input } from "../core/Input";
import { createHoloMaterial } from "../holo/holoMaterial";
import type { Machines } from "../machines/Machines";
import { MachineView } from "../machines/MachineView";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import { drillHint } from "../scanner/markers";
import { groundAim } from "../world/groundAim";
import type { Ground } from "../world/streaming/Ground";
import type { Vegetation } from "../world/vegetation/Vegetation";
import type { InteractPrompt } from "./Interaction";
import { PortMarkers } from "./PortMarkers";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
export class BuildMode {
  item: ItemId | null = null;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private detents = new Detents();
  readonly nudge = new MachineLock(this.group);
  private guides = new AlignmentGuides(this.group);
  private view: MachineView | null = null;
  private ports: PortMarkers | null = null;
  private readonly material = createHoloMaterial(OK, { opacity: 0.85 });
  private rot = 0;
  /** A lift being placed to carry items down (F turns it), and how many floors it climbs (T: 1..4). */
  private reversed = false;
  private floors: LiftFloors = 1;
  private sendIn = 0;
  private time = 0;
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly machines: Machines,
    private readonly vegetation: Vegetation,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly belts: Belts,
    private readonly inventory: () => Inventory,
  ) {}
  get active() {
    return this.item !== null;
  }
  start(item: ItemId) {
    const type = MACHINE_FOR_ITEM[item];
    if (!type) return;
    this.stop();
    this.item = item;
    this.reversed = false;
    this.floors = 1;
    this.hologram(type);
    this.sendIn = 0;
  }
  stop() {
    if (!this.item) return;
    this.nudge.reset();
    this.guides.clear();
    this.item = null;
    this.prompt = null;
    if (this.view) {
      this.group.remove(this.view.group);
      this.view.dispose();
      this.view = null;
    }
    this.ports?.dispose();
    this.ports = null;
    this.net.send({ t: "ghost", item: null, x: 0, z: 0, rot: 0, ok: false });
  }
  update(input: Input, dt: number) {
    const next = this.item && this.nudge.variant(input, this.item, this.inventory());
    if (next && MACHINE_FOR_ITEM[next]) {
      this.item = next;
      this.hologram(MACHINE_FOR_ITEM[next]);
    }
    const item = this.item;
    const type = item ? MACHINE_FOR_ITEM[item] : undefined;
    if (!item || !type || !this.view) return;
    if (input.pressed("secondary") || (this.inventory()[item] ?? 0) < 1) {
      this.stop();
      return;
    }
    this.time += dt;
    if (input.pressed("rotate")) this.rot += Math.PI / 4;
    if (type === "lift" && input.pressed("inspect")) {
      this.reversed = !this.reversed;
      this.markPorts(type);
      this.audio.ui("click");
    }
    if (type === "lift" && input.pressed("mark")) {
      this.floors = ((this.floors % LIFT.MAX_FLOORS) + 1) as LiftFloors;
      this.hologram(type);
      this.audio.ui("click");
    }
    this.rot += input.consumeWheel() * (Math.PI / 12);
    const { p, aim, rot, precise, inline } = placement(
      type,
      this.rot,
      this.world,
      this.machines,
      this.belts,
      (id) => this.vegetation.felled.has(id),
      this.player.pos,
      this.player.yaw,
      this.aim(),
      this.o,
      this.d,
      input,
      this.nudge,
      this.guides,
    );
    const y = p.ok && p.y !== undefined ? p.y : undefined;
    const g = this.view.group;
    g.position.set(p.x, machineGroundY({ type, x: p.x, z: p.z, y }, this.ground) + 0.02, p.z);
    g.rotation.y = rot;
    this.detents.update(this.audio, input, this.nudge.locked, this.guides.axes, !!next);
    this.nudge.show(g.position);
    this.material.uniforms.uColor!.value.copy(p.ok ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.view.apply({ working: p.ok, powered: true, fill: 0, load: 0, reversed: this.reversed }, dt);
    this.ports?.update(dt);
    const name = ITEMS[item].name;
    const turn = type === "lift" ? liftHint(this.reversed, this.floors) : "";
    this.prompt = p.ok
      ? { key: t("prompts.keyClick"), label: t("prompts.buildPlace", { name, turn }) }
      : { key: "✕", label: t("prompts.buildFail", { reason: p.reason ?? "" }) };
    if (inline && p.ok) this.prompt.label = t("prompts.buildInline", { name });
    this.prompt.subtitle =
      (p.ok && "node" in p && !this.nudge.locked ? drillHint(this.world, type, p.node) : "") + this.nudge.hint;
    if (type === "geothermal" && p.ok) this.prompt.subtitle = `${geothermalKW(p.x, p.z)} kW  ${this.nudge.hint}`;
    if (input.pressed("primary")) {
      const reversed = type === "lift" && this.reversed ? true : undefined;
      const floors = type === "lift" && this.floors > 1 ? this.floors : undefined;
      if (p.ok)
        this.net.send(
          inline ?? { t: "build", precise, item, x: aim.x, z: aim.z, rot: this.rot, y: aim.y, reversed, floors },
        );
      this.audio.ui(p.ok ? "click" : "error");
    }
    this.sendIn -= dt;
    if (this.sendIn <= 0) {
      this.sendIn = 0.1;
      this.net.send({ t: "ghost", item, x: p.x, z: p.z, rot, ok: p.ok, y });
    }
  }
  /** T on a lift is its height, not a ping. */
  get usesT() {
    return this.item === "lift";
  }
  /** The hologram of `type` (a lift as tall as its floors), with its mouths marked. */
  private hologram(type: MachineType) {
    if (this.view) {
      this.group.remove(this.view.group);
      this.view.dispose();
    }
    this.view = new MachineView(type, this.material, this.material, { floors: this.floors });
    this.ports?.dispose();
    this.ports = null;
    this.markPorts(type);
    this.group.add(this.view.group);
  }
  /** Arrows and labels on the hologram's mouths, as they will work (a reversed lift's swapped, a tall one's top raised). */
  private markPorts(type: MachineType) {
    this.ports?.dispose();
    if (this.ports) this.view?.group.remove(this.ports.group);
    this.ports = new PortMarkers(type, this.reversed, this.floors);
    this.view?.group.add(this.ports.group);
  }
  private aim(): { x: number; y: number; z: number } {
    return groundAim(this.camera, this.ground, this.player.pos, this.machines.floors, this.o, this.d);
  }
}
// The lift's keys in the prompt: F its way, T its height.
const liftHint = (reversed: boolean, floors: number) =>
  t(reversed ? "prompts.liftReversed" : "prompts.liftNormal", { n: floors, m: floors * LIFT.FLOOR_M });
