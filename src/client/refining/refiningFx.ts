import * as THREE from "three";
import type { MachineType } from "../../shared/data/machines";
import { FLUIDS } from "../../shared/refining/fluids";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { REFINING_ANCHORS } from "./refiningModels";

/** Cherenkov blue: the reactor's core and the light it throws around at night. */
const CHERENKOV = new THREE.Color("#3f9dff");
const EMPTY = new THREE.Color("#7d868f");
const TINT = Object.fromEntries(Object.entries(FLUIDS).map(([k, f]) => [k, new THREE.Color(f.color)])) as Record<
  keyof typeof FLUIDS,
  THREE.Color
>;

/**
 * The refining machines' moving and glowing parts (MachineView hands them over): the gas collector's fan spins while
 * it works, the tank's sight glass rises with its fill and takes the color of what it holds (cyan water, acid-green
 * gas, grey when empty), and the reactor's core pulses Cherenkov blue and lights the ground around it while it runs.
 */
export class RefiningFx {
  private readonly own: THREE.Material[] = [];
  private readonly glass: THREE.MeshStandardMaterial | null = null;
  private readonly core: THREE.MeshStandardMaterial | null = null;
  private readonly light: THREE.PointLight | null = null;
  private glow = 0;

  private constructor(
    private readonly type: MachineType,
    private readonly part: (name: MachinePart) => THREE.Mesh,
    group: THREE.Group,
    override: THREE.Material | undefined,
  ) {
    if (type === "fluid_tank") {
      const level = part("fluid_tank_level");
      level.position.copy(REFINING_ANCHORS.tankLevel);
      level.castShadow = false;
      if (!override) level.material = this.glass = this.mine(this.lit(EMPTY));
    } else if (type === "gas_collector") part("gas_collector_rotor").position.copy(REFINING_ANCHORS.collectorRotor);
    else if (type === "reactor") {
      const core = part("reactor_core");
      core.castShadow = false;
      if (override) return;
      core.material = this.core = this.mine(this.lit(CHERENKOV));
      this.light = new THREE.PointLight(CHERENKOV, 0, 34, 1.6);
      this.light.position.copy(REFINING_ANCHORS.reactorCore).add(new THREE.Vector3(0, 0.6, 1.4));
      group.add(this.light);
    }
  }

  /** The effects of a machine of this type (null for anything else). `override`: a ghost or hologram, without lights. */
  static for(
    type: MachineType,
    part: (name: MachinePart) => THREE.Mesh,
    group: THREE.Group,
    override?: THREE.Material,
  ) {
    const ours = type === "fluid_tank" || type === "gas_collector" || type === "reactor";
    return ours ? new RefiningFx(type, part, group, override) : null;
  }

  /** `spin`: how far the machine's moving parts have turned; `speed`: 0..1 how fast they turn now. */
  apply(look: MachineLook, dt: number, time: number, spin: number) {
    if (this.type === "gas_collector") this.part("gas_collector_rotor").rotation.y = spin * 12;
    else if (this.type === "fluid_tank") {
      this.part("fluid_tank_level").scale.y = Math.max(0.001, Math.min(1, look.fill));
      if (!this.glass) return;
      const kind = look.fluid ?? null;
      this.glass.emissive.copy(kind ? TINT[kind] : EMPTY);
      this.glass.emissiveIntensity = kind ? 1.6 + (look.working ? 0.5 * Math.sin(time * 4) : 0) : 0.25;
    } else if (this.type === "reactor" && this.core) {
      this.glow += ((look.working ? 0.7 + 0.3 * look.load : 0) - this.glow) * Math.min(1, dt * 1.2);
      const pulse = 0.82 + 0.12 * Math.sin(time * 2.1) + 0.06 * Math.sin(time * 7.7);
      this.core.emissiveIntensity = 0.15 + 5.5 * this.glow * pulse;
      if (this.light) this.light.intensity = 135 * this.glow * pulse;
    }
  }

  dispose() {
    for (const m of this.own) m.dispose();
    this.light?.removeFromParent();
    this.light?.dispose();
  }

  private lit(color: THREE.Color) {
    return new THREE.MeshStandardMaterial({ color: "#0a0d10", emissive: color, roughness: 0.15, toneMapped: true });
  }

  private mine<T extends THREE.Material>(m: T): T {
    this.own.push(m);
    return m;
  }
}
