import * as THREE from "three";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { FLUIDS } from "../../shared/fluids/kinds";
import type { MachineState } from "../../shared/net/protocol";
import { GAUGE, hasPart, pivot } from "../../shared/petro/layout";
import { isBigTank, isBurner, isPetro, isPlant, isWell, type PetroType } from "../../shared/petro/types";
import type { MachineLook } from "../machines/MachineView";

/** What a G11 machine shows: lamps by its state, a tank's gauge by its level, in the color of what it holds. */
export function petroLook(m: MachineState): MachineLook {
  const def = MACHINES[m.type];
  const held = Object.entries(m.fluids ?? {}).find(([, n]) => (n ?? 0) > 0.5)?.[0];
  const fluid = m.fluid ?? (held as MachineLook["fluid"]) ?? null;
  const moving = (m.flow ?? 0) !== 0;
  if (isBigTank(m.type)) return { working: moving, powered: m.water > 0, fill: m.water / def.tank, load: 0, fluid };
  if (isWell(m.type)) return { working: m.working, powered: m.powered, fill: m.water / def.capacity, load: 1, fluid };
  if (isBurner(m.type)) return { working: m.working, powered: m.powered, fill: 0, load: m.load, fluid };
  if (isPlant(m.type)) return { working: m.working, powered: m.powered, fill: m.progress, load: 1, fluid };
  if (m.type === "flow_valve")
    return { working: moving, powered: !!m.fluid, fill: (m.limit ?? 2400) / 2400, load: 1, fluid };
  // Fittings with no power of their own are "on" while fluid runs through them.
  const passive = def.drawKW === 0;
  return { working: passive ? moving : m.working, powered: passive ? !!m.fluid : m.powered, fill: 0, load: 1, fluid };
}

const EMPTY = new THREE.Color("#5d6670");
const tint = new THREE.Color();

/** How each moving part turns with `spin` (radians of work done so far); the mesh sits at its pivot. */
const TURN: Partial<Record<PetroType, (part: THREE.Mesh, spin: number, load: number) => void>> = {
  // The walking beam nods about its saddle; the derrick's block runs up and down the mast.
  oil_pump: (p, s) => p.rotation.set(0.24 * Math.sin(s * 2.1), 0, 0),
  oil_derrick: (p, s) => p.position.setY(pivot("oil_derrick")[1] + 5 + 5 * Math.sin(s * 0.9)),
  oil_platform: (p, s) => p.rotation.set(0, 0.5 * Math.sin(s * 0.35), 0),
  cracker: (p, s) => p.rotation.set(0, s * 9, 0),
  fuel_refinery: (p, s) => p.rotation.set(s * 6, 0, 0),
  polymer_plant: (p, s) => p.rotation.set(s * 2.4, 0, 0),
  chem_plant: (p, s) => p.rotation.set(0, s * 3.2, 0),
  treatment: (p, s) => p.rotation.set(0, s * 0.45, 0),
  packager: (p, s) => p.rotation.set(0, Math.floor(s * 0.5) * (Math.PI / 4) + ease((s * 0.5) % 1) * (Math.PI / 4), 0),
  unpackager: (p, s) =>
    p.rotation.set(0, -Math.floor(s * 0.5) * (Math.PI / 4) - ease((s * 0.5) % 1) * (Math.PI / 4), 0),
  fuel_gen: (p, s, load) => p.rotation.set(s * (6 + 8 * load), 0, 0),
  gas_turbine: (p, s, load) => p.rotation.set(0, 0, s * (14 + 22 * load)),
  combined: (p, s) => p.rotation.set(0, s * 7, 0),
  booster: (p, s) => p.rotation.set(0, 0, s * 16),
  booster2: (p, s) => p.rotation.set(0, 0, s * 16),
  fluid_dock: (p, s) => p.rotation.set(0, 0.6 * Math.sin(s * 0.8), 0),
};
/** A carousel steps: it turns during the first third of each beat, then waits for its container to fill. */
const ease = (t: number) => (t < 0.35 ? 0.5 - 0.5 * Math.cos((t / 0.35) * Math.PI) : 1);

/**
 * Move a G11 machine's parts: its rotor at its pivot, turning with the work done; a valve's handwheel by its
 * setting; a tank's gauge to its level, glowing in its fluid's color. False for any other machine.
 */
export function drivePetro(
  type: MachineType,
  meshes: ReadonlyMap<string, THREE.Mesh>,
  spin: number,
  look: MachineLook,
): boolean {
  if (!isPetro(type)) return false;
  const rotor = hasPart(type, "rotor") ? meshes.get(`${type}_rotor`) : undefined;
  if (rotor) {
    if (type !== "oil_derrick") rotor.position.set(...pivot(type));
    else rotor.position.set(pivot(type)[0], rotor.position.y, pivot(type)[2]);
    if (type === "flow_valve") rotor.rotation.set(0, look.fill * Math.PI * 4, 0);
    else TURN[type]?.(rotor, spin, look.load);
  }
  const level = meshes.get(`${type}_level`);
  const gauge = GAUGE[type];
  if (level && gauge) {
    level.scale.y = Math.max(0.001, Math.min(1, look.fill)) * gauge[1];
    const m = level.material;
    if (m instanceof THREE.MeshStandardMaterial && m.emissive) {
      m.emissive.copy(look.fluid ? tint.set(FLUIDS[look.fluid].color) : EMPTY);
      m.emissiveIntensity = look.fluid ? 1.8 : 0.3;
    }
  }
  return true;
}
