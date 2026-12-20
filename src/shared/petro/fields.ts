import { WORLD } from "../data/constants";
import { t } from "../i18n/t";
import type { WorldGen } from "../world/worldgen";

/**
 * Oil fields: liquid crude under the ground or under the sea bed, one every few hundred metres, told from the seed
 * alone like everything in the world (no save holds them, so worlds older than them have theirs too). Nothing levels
 * the terrain for them and they never run dry: a well stands on a field and pumps `purity` times its nominal flow.
 */
export interface OilField {
  id: number;
  x: number;
  z: number;
  /** Under the sea: only a platform reaches it. */
  sea: boolean;
  purity: 0.75 | 1 | 1.5;
}

/** The world is cut in cells this wide (m); about half of them hold a field. */
export const FIELD_CELL = 176;
/** A well snaps to a field this near its aim (m), and stays this far from the spawn and from ore deposits. */
export const FIELD_SNAP = 9;
const SPAWN_CLEAR = 60;
const SHARE = 0.55;
const PURITY = [0.75, 1, 1, 1.5] as const;
const OFFSET = 20000;
const cache = new WeakMap<WorldGen, Map<number, OilField | null>>();

function rng(seed: number, a: number, b: number) {
  let h = (seed ^ Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77) ^ 0x51ed270b) >>> 0;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    h = (h ^ (h >>> 15)) >>> 0;
    return h / 4294967296;
  };
}

/** Every point of a ring of radius `r` around (x, z) passes `ok` (its height). */
function ring(world: WorldGen, x: number, z: number, r: number, ok: (h: number) => boolean) {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    if (!ok(world.height(x + r * Math.sin(a), z + r * Math.cos(a)))) return false;
  }
  return true;
}

function build(world: WorldGen, cx: number, cz: number): OilField | null {
  const rand = rng(world.seed, cx, cz);
  if (rand() > SHARE) return null;
  const id = (cx + OFFSET) * 40000 + (cz + OFFSET);
  const purity = PURITY[Math.floor(rand() * PURITY.length)] ?? 1;
  for (let i = 0; i < 8; i++) {
    const x = Math.round((cx + 0.12 + rand() * 0.76) * FIELD_CELL);
    const z = Math.round((cz + 0.12 + rand() * 0.76) * FIELD_CELL);
    if (Math.hypot(x, z) < SPAWN_CLEAR || world.nearDeposit(x, z, 14)) continue;
    const h = world.height(x, z);
    const sea = h < WORLD.SEA_LEVEL - 1.2;
    // A platform needs deep water all around; a pumpjack level, dry ground.
    if (sea && ring(world, x, z, 11.5, (v) => v < WORLD.SEA_LEVEL - 0.6)) return { id, x, z, sea, purity };
    if (!sea && h > WORLD.SEA_LEVEL + 1 && ring(world, x, z, 5, (v) => Math.abs(v - h) < 0.9))
      return { id, x, z, sea, purity };
  }
  return null;
}

function cell(world: WorldGen, cx: number, cz: number) {
  const known = cache.get(world) ?? new Map<number, OilField | null>();
  cache.set(world, known);
  const key = (cx + OFFSET) * 40000 + (cz + OFFSET);
  const seen = known.get(key);
  if (seen !== undefined) return seen;
  const f = build(world, cx, cz);
  known.set(key, f);
  return f;
}

/** The fields whose center is within `radius` of (x, z). */
export function fieldsNear(world: WorldGen, x: number, z: number, radius: number): OilField[] {
  const out: OilField[] = [];
  const [x0, x1] = [Math.floor((x - radius) / FIELD_CELL), Math.floor((x + radius) / FIELD_CELL)];
  const [z0, z1] = [Math.floor((z - radius) / FIELD_CELL), Math.floor((z + radius) / FIELD_CELL)];
  for (let cx = x0; cx <= x1; cx++)
    for (let cz = z0; cz <= z1; cz++) {
      const f = cell(world, cx, cz);
      if (f && Math.hypot(f.x - x, f.z - z) <= radius) out.push(f);
    }
  return out;
}

/** The field a well aimed at (x, z) stands on, if one is near enough. */
export const fieldAt = (world: WorldGen, x: number, z: number, snap = FIELD_SNAP) =>
  fieldsNear(world, x, z, snap).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];

/** Where a well of this kind aimed at (x, z) goes: on its field's center, or why it cannot stand there. */
export function oilSpot(world: WorldGen, kind: "land" | "sea", x: number, z: number): OilField | string {
  const f = fieldAt(world, x, z);
  return f && f.sea === (kind === "sea") ? f : t(kind === "sea" ? "petro.onOilSea" : "petro.onOilLand");
}

/** "Yacimiento marino · pureza 150 %". */
export const fieldLabel = (purity: number, sea: boolean) =>
  `${t(sea ? "petro.fieldSea" : "petro.field")} · ${t("petro.purity", { pct: Math.round(purity * 100) })}`;
