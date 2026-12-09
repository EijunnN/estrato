import * as THREE from "three";
import type { MachineType } from "../../shared/data/machines";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { type FloodSource, floodlights } from "./floodlightPool";
import { UTILITY_ANCHORS } from "./utilityModels";

/**
 * The utility towers' moving and glowing parts (MachineView hands them over). A floodlight's reflector bar glows
 * warm white while it works (bloom carries it far) and it joins the shared pool of real lights; a radar tower's dish
 * turns steadily while it works and coasts to a stop when it stops.
 */
export class UtilityFx {
  private readonly heads: THREE.Mesh | null = null;
  private readonly dish: THREE.Mesh | null = null;
  private readonly glow: THREE.MeshStandardMaterial | null = null;
  private readonly source: FloodSource | null = null;
  private turn = 0;
  private speed = 0;
  private on = false;

  private constructor(
    readonly type: "floodlight" | "radar_tower",
    part: (name: MachinePart) => THREE.Mesh,
    real: boolean,
  ) {
    if (type === "radar_tower") {
      this.dish = part("radar_tower_dish");
      this.dish.position.copy(UTILITY_ANCHORS.dish);
      return;
    }
    this.heads = part("floodlight_heads");
    this.heads.position.copy(UTILITY_ANCHORS.heads);
    if (!real) return;
    this.glow = new THREE.MeshStandardMaterial({ color: "#2a2620", emissive: "#fff0cf", roughness: 0.25 });
    this.heads.material = this.glow;
    this.source = { head: this.heads };
  }

  /** The effects of a machine of this type (null for anything else). `override`: a ghost or hologram, unlit. */
  static for(type: MachineType, part: (name: MachinePart) => THREE.Mesh, override?: THREE.Material) {
    return type === "floodlight" || type === "radar_tower" ? new UtilityFx(type, part, !override) : null;
  }

  apply(look: MachineLook, dt: number) {
    if (this.dish) {
      this.speed += ((look.working ? 1 : 0) - this.speed) * Math.min(1, dt * 0.8);
      this.turn += this.speed * dt * 1.4; // a turn every ~4.5 s
      this.dish.rotation.y = this.turn;
      return;
    }
    if (!this.glow || !this.source) return;
    this.glow.emissiveIntensity = look.working ? 7 : look.powered ? 0.15 : 0;
    if (look.working === this.on) return;
    this.on = look.working;
    floodlights.set(this.source, this.on);
  }

  dispose() {
    this.glow?.dispose();
    if (this.source) floodlights.set(this.source, false);
  }
}
