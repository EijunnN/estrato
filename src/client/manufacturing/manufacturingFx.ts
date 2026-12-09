import * as THREE from "three";
import type { MachineType } from "../../shared/data/machines";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { MANUFACTURING_ANCHORS } from "./manufacturingModels";

/** The welding arc: cold cyan-white. */
const ARC = new THREE.Color("#9ff4ff");

/**
 * The manufacturer's moving parts (MachineView hands them over): its arm sweeps across the fixture while it works,
 * pausing at each weld, and the torch's arc flickers and lights the bay (and the ground in front of it at night).
 */
export class ManufacturingFx {
  private readonly light: THREE.PointLight | null = null;
  private readonly arm: THREE.Mesh;
  private sweep = 0;

  private constructor(part: (name: MachinePart) => THREE.Mesh, override: THREE.Material | undefined) {
    this.arm = part("manufacturer_arm");
    this.arm.position.copy(MANUFACTURING_ANCHORS.arm);
    if (override) return;
    this.light = new THREE.PointLight(ARC, 0, 9, 1.8);
    this.light.position.copy(MANUFACTURING_ANCHORS.armTip);
    this.arm.add(this.light);
  }

  /** The effects of a machine of this type (null for anything else). `override`: a ghost or hologram, without lights. */
  static for(type: MachineType, part: (name: MachinePart) => THREE.Mesh, override?: THREE.Material) {
    return type === "manufacturer" ? new ManufacturingFx(part, override) : null;
  }

  /** `spin`: how far the machine's moving parts have turned (it only advances while working). */
  apply(look: MachineLook, dt: number, time: number, spin: number) {
    // Sweep between three weld spots (~±40°), easing in and out of each, about one a second at full speed.
    const phase = spin * 1.2;
    const spot = Math.floor(phase) % 4;
    const ease = 0.5 - 0.5 * Math.cos(Math.min(1, (phase % 1) * 1.6) * Math.PI);
    const angles = [-0.7, 0, 0.7, 0];
    const from = angles[spot] ?? 0;
    const to = angles[(spot + 1) % 4] ?? 0;
    this.sweep += (from + (to - from) * ease - this.sweep) * Math.min(1, dt * 8);
    this.arm.rotation.y = this.sweep;
    if (!this.light) return;
    // The arc burns while the arm rests on a spot, never while it moves.
    const welding = look.working && phase % 1 > 0.62;
    const flicker = 0.6 + 0.4 * Math.sin(time * 53) * Math.sin(time * 31.7);
    this.light.intensity = welding ? 26 * flicker : 0;
  }

  dispose() {
    this.light?.removeFromParent();
    this.light?.dispose();
  }
}
