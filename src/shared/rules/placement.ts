import { WORLD } from "../data/constants";
import { BUILD_REACH, DEPOSIT_SNAP, MACHINES, type MachineType, SKIRT_DEPTH } from "../data/machines";
import { VEG_CHUNK } from "../world/ids";
import { TRUNK_RADIUS } from "../world/vegetation";
import { depositRadius, type WorldGen } from "../world/worldgen";

/** A machine already standing (only what placement needs). */
export interface Footprint {
  type: MachineType;
  x: number;
  z: number;
  node: number | null;
}

export type Placement =
  | { ok: true; x: number; z: number; node: number | null }
  | { ok: false; x: number; z: number; reason: string };

export interface PlacementQuery {
  type: MachineType;
  x: number;
  z: number;
  /** Builder position (reach check). */
  from: { x: number; z: number };
  machines: Iterable<Footprint>;
  /** Trees cut down (by id) no longer block. */
  felled?: (treeId: number) => boolean;
}

/** How deep the water must be under a floating machine's center (m). */
export const WATER_DEPTH = 0.35;

/** The height a machine stands at: the water's surface for floating ones (pumps), else the ground at its center. */
export function machineGroundY(
  m: Pick<Footprint, "type" | "x" | "z">,
  ground: { height(x: number, z: number): number },
) {
  return MACHINES[m.type].onWater ? WORLD.SEA_LEVEL : ground.height(m.x, m.z);
}

/**
 * Where a machine may stand: extractors snap onto the center of a free deposit;
 * pumps float on water at least WATER_DEPTH deep; everything else must be on dry land not so steep
 * that the buried skirt shows. All within reach, clear of other machines,
 * deposit crusts and tree trunks. Shared so the build ghost shows exactly what the server will accept.
 */
export function checkPlacement(world: WorldGen, q: PlacementQuery): Placement {
  const def = MACHINES[q.type];
  let { x, z } = q;
  let node: number | null = null;
  const fail = (reason: string): Placement => ({ ok: false, x, z, reason });
  const near = world.depositsNear(x, z, 14);
  if (def.onDeposit) {
    let best = Number.POSITIVE_INFINITY;
    for (const d of near) {
      const dist = Math.hypot(d.x - x, d.z - z);
      if (dist < Math.max(DEPOSIT_SNAP, depositRadius(d)) && dist < best) {
        best = dist;
        node = d.id;
        x = d.x;
        z = d.z;
      }
    }
    if (node === null) return fail("Debe ir sobre un yacimiento");
  }
  if (Math.hypot(x - q.from.x, z - q.from.z) > BUILD_REACH) return fail("Demasiado lejos");
  for (const m of q.machines) {
    if (node !== null && m.node === node) return fail("Yacimiento ocupado");
    if (Math.hypot(m.x - x, m.z - z) < def.radius + MACHINES[m.type].radius) return fail("Choca con otra máquina");
  }
  if (!def.onDeposit) {
    for (const d of near)
      if (Math.hypot(d.x - x, d.z - z) < depositRadius(d) + def.radius) return fail("Encima de un yacimiento");
  }
  if (treeInTheWay(world, x, z, def.radius, q.felled)) return fail("Hay un árbol en medio");
  const center = world.height(x, z);
  if (def.onWater)
    return center <= WORLD.SEA_LEVEL - WATER_DEPTH ? { ok: true, x, z, node } : fail("Debe ir en el agua");
  // The machine stands at its center's height; its buried skirt must reach the ground all around.
  let lo = center;
  let hi = center;
  for (let k = 0; k < 8; k++) {
    const h = world.height(x + Math.cos(k * 0.785) * def.radius, z + Math.sin(k * 0.785) * def.radius);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  if (lo < WORLD.SEA_LEVEL + 0.2) return fail("No se puede construir en el agua");
  if (hi - lo > def.radius * 0.9 || center - lo > SKIRT_DEPTH) return fail("Terreno demasiado inclinado");
  return { ok: true, x, z, node };
}

function treeInTheWay(world: WorldGen, x: number, z: number, r: number, felled?: (id: number) => boolean): boolean {
  const c0x = Math.floor((x - r - 2) / VEG_CHUNK);
  const c1x = Math.floor((x + r + 2) / VEG_CHUNK);
  const c0z = Math.floor((z - r - 2) / VEG_CHUNK);
  const c1z = Math.floor((z + r + 2) / VEG_CHUNK);
  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cz = c0z; cz <= c1z; cz++) {
      for (const t of world.vegetationChunk(cx, cz).trees) {
        const trunk = TRUNK_RADIUS[t.species] * t.scale;
        if (trunk <= 0 || felled?.(t.id)) continue;
        if (Math.hypot(t.x - x, t.z - z) < r + trunk) return true;
      }
    }
  }
  return false;
}
