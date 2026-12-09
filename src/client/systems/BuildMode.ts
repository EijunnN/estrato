import * as THREE from "three";
import { WORLD } from "../../shared/data/constants";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { BUILD_REACH, MACHINE_FOR_ITEM } from "../../shared/data/machines";
import type { Inventory } from "../../shared/net/protocol";
import { checkPlacement, machineGroundY } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { createHoloMaterial } from "../holo/holoMaterial";
import type { Machines } from "../machines/Machines";
import { MachineView } from "../machines/MachineView";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { Ground } from "../world/streaming/Ground";
import type { Vegetation } from "../world/vegetation/Vegetation";
import type { InteractPrompt } from "./Interaction";
import { PortMarkers } from "./PortMarkers";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
const STEP = Math.PI / 4;

/**
 * Placing a machine kit: a hologram of the machine follows the crosshair on the
 * ground (extractors snap onto deposits), green where the server will accept it
 * and red with the reason where not, with arrows on its item mouths (input /
 * output, see PortMarkers). R / wheel rotate, click places, right click cancels. Teammates see the same preview (sent ~10 times a second).
 */
export class BuildMode {
  item: ItemId | null = null;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private view: MachineView | null = null;
  private ports: PortMarkers | null = null;
  private readonly material = createHoloMaterial(OK, { opacity: 0.85 });
  private rot = 0;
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
    this.view = new MachineView(type, this.material, this.material);
    this.ports = new PortMarkers(type);
    this.view.group.add(this.ports.group);
    this.group.add(this.view.group);
    this.sendIn = 0;
  }

  stop() {
    if (!this.item) return;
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
    const item = this.item;
    const type = item ? MACHINE_FOR_ITEM[item] : undefined;
    if (!item || !type || !this.view) return;
    if (input.pressed("secondary") || (this.inventory()[item] ?? 0) < 1) {
      this.stop();
      return;
    }
    this.time += dt;
    if (input.pressed("rotate")) this.rot += STEP;
    this.rot += input.consumeWheel() * (STEP / 3);
    const aim = this.aim();
    const p = checkPlacement(this.world, {
      type,
      x: aim.x,
      z: aim.z,
      from: this.player.pos,
      machines: this.machines.footprints(),
      felled: (id) => this.vegetation.felled.has(id),
    });
    const g = this.view.group;
    g.position.set(p.x, machineGroundY({ type, x: p.x, z: p.z }, this.ground) + 0.02, p.z);
    g.rotation.y = this.rot;
    this.material.uniforms.uColor!.value.copy(p.ok ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.view.apply({ working: p.ok, powered: true, fill: 0, load: 0 }, dt);
    this.ports?.update(dt);
    const name = ITEMS[item].name;
    this.prompt = p.ok
      ? { key: "CLIC", label: `Colocar ${name} · R girar · Clic der. cancelar` }
      : { key: "✕", label: `${p.reason} · Clic der. cancelar` };
    if (input.pressed("primary")) {
      if (p.ok) this.net.send({ t: "build", item, x: p.x, z: p.z, rot: this.rot });
      this.audio.ui(p.ok ? "click" : "error");
    }
    this.sendIn -= dt;
    if (this.sendIn <= 0) {
      this.sendIn = 0.1;
      this.net.send({ t: "ghost", item, x: p.x, z: p.z, rot: this.rot, ok: p.ok });
    }
  }

  private aim(): { x: number; z: number } {
    return groundAim(this.camera, this.ground, this.player.pos, this.o, this.d);
  }
}

/** Ground (or water surface) point under the crosshair, clamped to build reach around `from`. */
export function groundAim(
  camera: THREE.Camera,
  ground: Ground,
  from: { x: number; z: number },
  o = new THREE.Vector3(),
  d = new THREE.Vector3(),
): { x: number; z: number } {
  camera.getWorldPosition(o);
  camera.getWorldDirection(d);
  let x = o.x + d.x * BUILD_REACH;
  let z = o.z + d.z * BUILD_REACH;
  for (let t = 1.5; t <= BUILD_REACH; t += 0.2) {
    const px = o.x + d.x * t;
    const pz = o.z + d.z * t;
    if (o.y + d.y * t > Math.max(ground.height(px, pz), WORLD.SEA_LEVEL)) continue;
    x = px;
    z = pz;
    break;
  }
  const dx = x - from.x;
  const dz = z - from.z;
  const len = Math.hypot(dx, dz);
  const max = BUILD_REACH - 0.5;
  return len > max ? { x: from.x + (dx / len) * max, z: from.z + (dz / len) * max } : { x, z };
}
