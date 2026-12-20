import * as THREE from "three";
import { MACHINES, type MachineType } from "../../../shared/data/machines";
import type { MachineLook } from "../MachineView";

/** Machines that carry a status beacon on top, readable from far away (flying over the factory with the jetpack). */
const BEACON_TYPES: ReadonlySet<MachineType> = new Set([
  "extractor",
  "smelter",
  "assembler",
  "generator",
  "turbine",
  "pump",
  "pump2",
  "pump3",
  "pump4",
  "drone_port",
  "train_station",
  "gas_collector",
  "refinery",
  "reactor",
  "manufacturer",
  "radar_tower",
] as const);

const GREEN = new THREE.Color("#5dff8a");
const AMBER = new THREE.Color("#ffb43a");
const RED = new THREE.Color("#ff4a3a");
const CYAN = new THREE.Color("#5fe4ff");

let halo: THREE.Texture | null = null;
/** A soft round glow, shared by every beacon. */
function haloTexture(): THREE.Texture {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.18, "rgba(255,255,255,0.85)");
    r.addColorStop(0.45, "rgba(255,255,255,0.22)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  halo = new THREE.CanvasTexture(c);
  return halo;
}

/**
 * A status beacon over a machine: a glowing point (additive, so bloom makes it carry) green while it works, amber
 * when it waits or is paused, red and blinking without power, fuel or water.
 */
export class Beacon {
  private readonly material = new THREE.SpriteMaterial({
    map: haloTexture(),
    color: GREEN,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  private readonly sprite = new THREE.Sprite(this.material);

  private constructor(type: MachineType, group: THREE.Group) {
    this.sprite.position.y = MACHINES[type].height + 0.55;
    if (type === "assembler") this.sprite.position.set(2.43, 3.99, 1.44);
    this.sprite.scale.setScalar(type === "assembler" ? 0.56 : 1.5);
    this.sprite.renderOrder = 2;
    group.add(this.sprite);
  }

  /** The beacon of a machine of this type, on `group`; null for machines without one. */
  static on(type: MachineType, group: THREE.Group): Beacon | null {
    return BEACON_TYPES.has(type) ? new Beacon(type, group) : null;
  }

  set(look: MachineLook, time: number) {
    const off = !look.working && !look.powered;
    this.material.color.copy(look.working ? GREEN : look.powered ? AMBER : RED);
    this.material.opacity = off ? (Math.sin(time * 4) > 0 ? 1 : 0.15) : look.working ? 0.95 : 0.8;
  }

  dispose() {
    this.material.dispose();
  }
}

/** A high-voltage tower's insulators: cyan while its line has power, dark glass when it has none. */
export function insulators(lamp: THREE.MeshStandardMaterial, look: MachineLook, time: number) {
  lamp.emissive.copy(CYAN);
  lamp.emissiveIntensity = look.powered ? (look.working ? 2.6 : 1.4) + 0.3 * Math.sin(time * 6) : 0.04;
}
