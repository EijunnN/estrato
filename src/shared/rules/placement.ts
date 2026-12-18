import { WORLD } from "../data/constants";
import { BUILD_REACH, DEPOSIT_SNAP, MACHINES, type MachineType, SKIRT_DEPTH } from "../data/machines";
import {
  floorUnder,
  isDeck,
  isWall,
  pieceTop,
  STRUCTURES,
  type StructureState,
  type StructureType,
  toLocal,
  toWorld,
} from "../data/structures";
import { fitsHydro } from "../hydro/tide";
import { getLocale } from "../i18n/locale";
import { t } from "../i18n/t";
import { isStackable, snapRise, stacksWith } from "../stacking/stacks";
import { treeInTheWay } from "../world/vegetation";
import { depositRadius, TOXIC, type WorldGen } from "../world/worldgen";
import { machineInPiece } from "./structures";

/** A machine already standing (only what placement needs). */
export interface Footprint {
  type: MachineType;
  x: number;
  z: number;
  node: number | null;
  /** Set when it stands on a foundation: the slab's top. */
  y?: number;
}

/** `y` is set on a foundation (its top), and `rot` too when the query had one: snapped to 45°. */
export type Placement =
  | { ok: true; x: number; z: number; node: number | null; y?: number; rot?: number }
  | { ok: false; x: number; z: number; reason: string };

export interface PlacementQuery {
  type: MachineType;
  x: number;
  z: number;
  /** Builder position (reach check; its height picks the floor when there is no `aimY`). */
  from: { x: number; z: number; y?: number };
  machines: Iterable<Footprint>;
  /** Foundations, ramps and walls: a machine may stand on a foundation. */
  structures?: Iterable<StructureState>;
  /** Height of the point aimed at, to pick between floors. */
  aimY?: number;
  /** The turn a machine is built with: on a foundation it snaps to 45° (and the position to 1 m). */
  rot?: number;
  /** A belt or pipe support raised this far (m, steps of 2) over its ground or foundation (stacking/stacks.ts). */
  rise?: number;
  /** Trees cut down (by id) no longer block. */
  felled?: (treeId: number) => boolean;
}

/** How deep the water must be under a floating machine's center (m). */
export const WATER_DEPTH = 0.35;
/** A rail pillar over water stands this far above the sea (its column reaches down to the bed): a railway bridge. */
export const PILLAR_DECK = 2.5;

/** The height a machine stands at: its foundation's top, the water's surface for floating ones (pumps), else the ground. */
export function machineGroundY(
  m: Pick<Footprint, "type" | "x" | "z" | "y">,
  ground: { height(x: number, z: number): number },
) {
  if (m.y !== undefined) return m.y;
  return MACHINES[m.type].onWater ? WORLD.SEA_LEVEL : ground.height(m.x, m.z);
}

/**
 * Where a machine may stand: extractors snap onto the center of a free deposit;
 * pumps float on water at least WATER_DEPTH deep; gas collectors only in toxic air; everything else must be on dry land not so steep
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
    if (node === null) return fail(t("rules.onDepositOnly"));
  }
  if (Math.hypot(x - q.from.x, z - q.from.z) > BUILD_REACH) return fail(t("rules.tooFar"));
  if (def.onToxic && world.toxicity(x, z) < TOXIC.THRESHOLD) return fail(t("rules.onToxicOnly"));
  const floors = q.structures ? [...q.structures] : [];
  const floor =
    def.onDeposit || def.onWater ? null : floorUnder(floors, x, z, q.aimY ?? q.from.y ?? world.height(x, z));
  if (floor) return onFloor(world, q, floor, floors, x, z);
  const wet = q.type === "rail_pillar" && world.height(x, z) < WORLD.SEA_LEVEL + 0.2;
  const rise = isStackable(q.type) ? snapRise(q.rise) : 0;
  const y = wet ? WORLD.SEA_LEVEL + PILLAR_DECK : machineGroundY({ type: q.type, x, z }, world) + rise;
  for (const m of q.machines) {
    if (node !== null && m.node === node) return fail(t("rules.depositTaken"));
    if (clash(world, m, q.type, x, y, z)) return fail(t("rules.hitsMachine"));
  }
  for (const s of floors) if (machineInPiece(s, { type: q.type, x, z }, y)) return fail(hitsPiece(s.type));
  if (!def.onDeposit) {
    for (const d of near)
      if (Math.hypot(d.x - x, d.z - z) < depositRadius(d) + def.radius) return fail(t("rules.onDeposit"));
  }
  if (wet) return { ok: true, x, z, node, y };
  if (treeInTheWay(world, x, z, def.radius, q.felled)) return fail(t("rules.treeInWay"));
  const center = world.height(x, z);
  if (q.type === "hydro") {
    if (!fitsHydro(world, x, z, q.rot ?? 0)) return fail(t("rules.hydroDepth"));
    return { ok: true, x, z, node };
  }
  if (def.onWater && q.type !== "pump") {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        r = def.radius * 0.88;
      if (world.height(x + r * Math.sin(a), z + r * Math.cos(a)) > WORLD.SEA_LEVEL - 0.25)
        return fail(t("rules.inWaterOnly"));
    }
  }
  if (def.onWater)
    return center <= WORLD.SEA_LEVEL - WATER_DEPTH ? { ok: true, x, z, node } : fail(t("rules.inWaterOnly"));
  // The machine stands at its center's height; its buried skirt must reach the ground all around.
  let lo = center;
  let hi = center;
  for (let k = 0; k < 8; k++) {
    const h = world.height(x + Math.cos(k * 0.785) * def.radius, z + Math.sin(k * 0.785) * def.radius);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  if (lo < WORLD.SEA_LEVEL + 0.2) return fail(t("rules.noBuildInWater"));
  if (hi - lo > def.radius * 0.9 || center - lo > SKIRT_DEPTH) return fail(t("rules.slopeTooSteep"));
  return rise > 0 ? { ok: true, x, z, node, y } : { ok: true, x, z, node };
}

/** "Collides with a <piece>": Spanish takes the article and a lowercase name, English the plain name. */
function hitsPiece(type: StructureType) {
  const name = STRUCTURES[type].name;
  if (getLocale() !== "es") return t("rules.hitsPieceM", { name });
  return t(type === "walkway" || type === "ramp" ? "rules.hitsPieceF" : "rules.hitsPieceM", {
    name: name.toLowerCase(),
  });
}

/** True if machine `m` stands where a new `type` at (x, y, z) would (machines on other floors, stacked supports pass). */
function clash(world: WorldGen, m: Footprint, type: MachineType, x: number, y: number, z: number) {
  const dy = machineGroundY(m, world) - y;
  if (Math.abs(dy) >= 3 || stacksWith(type, m.type, dy)) return false;
  return Math.hypot(m.x - x, m.z - z) < MACHINES[type].radius + MACHINES[m.type].radius;
}

/**
 * A machine on a foundation: no slope, water or tree checks (the slab is flat and clear), on a 1 m grid square to the
 * slab, turned in 45° steps, and wholly over foundations at the same height (it may span several).
 */
function onFloor(
  world: WorldGen,
  q: PlacementQuery,
  floor: StructureState,
  floors: StructureState[],
  ax: number,
  az: number,
) {
  const def = MACHINES[q.type];
  const [lx, lz] = toLocal(floor, ax, az);
  // A machine built by hand (with a turn) snaps; supports and poles laid along a line stay where they were put.
  const [x, z] = q.rot === undefined ? [ax, az] : toWorld(floor, Math.round(lx), Math.round(lz));
  const rot = q.rot === undefined ? undefined : Math.round(q.rot / (Math.PI / 4)) * (Math.PI / 4);
  const fail = (reason: string): Placement => ({ ok: false, x, z, reason });
  if (floor.type === "ramp") return fail(t("rules.noBuildOnRamp"));
  if (!isDeck(floor.type)) return fail(t("rules.needFloor"));
  const y = floor.y;
  const top = y + (isStackable(q.type) ? snapRise(q.rise) : 0); // a raised support stands this high
  const flush = (px: number, pz: number) =>
    floors.some((s) => isDeck(s.type) && Math.abs(s.y - y) < 0.05 && pieceTop(s, px, pz) !== null);
  for (let k = 0; k < 8; k++)
    if (!flush(x + Math.cos(k * 0.785) * def.radius * 0.8, z + Math.sin(k * 0.785) * def.radius * 0.8))
      return fail(t("rules.noFitFoundation"));
  for (const m of q.machines) if (clash(world, m, q.type, x, top, z)) return fail(t("rules.hitsMachine"));
  for (const s of floors)
    if (machineInPiece(s, { type: q.type, x, z, y: top }, top))
      return fail(t(isWall(s.type) ? "rules.hitsWall" : "rules.hitsStructure"));
  return { ok: true, x, z, node: null, y: top, rot } satisfies Placement;
}
