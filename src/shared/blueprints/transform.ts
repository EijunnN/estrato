import { pipeItem } from "../../shared/hydraulics/lines";
import type { ItemId } from "../data/items";
import { MACHINES } from "../data/machines";
import { BELT_ITEM } from "../data/ports";
import { manufactureRecipe } from "../data/production/manufacturing";
import { refineRecipe } from "../data/production/refining";
import { RECIPES } from "../data/recipes";
import { STRUCTURE } from "../data/structures";
import type { TechId } from "../data/tech";
import type { BeltState, CableState, Inventory, PipeState } from "../net/protocol";
import { processOf } from "../petro/process";
import { fluidLookup } from "../refining/fluidNet";
import { type Obstructed, overlap } from "../routing/beltCollision";
import type { BeltPath, Heightfield, Vec3 } from "../rules/beltCurve";
import { checkBelt } from "../rules/belts";
import { checkPipe } from "../rules/pipes";
import { checkWire } from "../rules/wiring";
import type { Blueprint } from "./blueprint";

export function rotateBlueprint(bp: Blueprint, x: number, y: number, z: number, rot: number, grid = { x: 0, z: 0 }) {
  const step = bp.structures.length ? STRUCTURE.GRID : 1;
  const ox = grid.x + Math.round((x - grid.x) / step) * step;
  const oz = grid.z + Math.round((z - grid.z) / step) * step;
  function turn<T extends { dx: number; dy: number; dz: number; rot: number }>(m: T, id: number) {
    const { dx, dy, dz } = m;
    const u = rot === 0 ? dx : rot === 1 ? dz : rot === 2 ? -dx : -dz;
    const v = rot === 0 ? dz : rot === 1 ? -dx : rot === 2 ? -dz : dx;
    return { ...m, id, x: ox + u, y: y + dy, z: oz + v, rot: (((m.rot + rot) % 4) * Math.PI) / 2 };
  }
  return { x: ox, y, z: oz, structures: bp.structures.map(turn), machines: bp.machines.map(turn) };
}
export type Layout = ReturnType<typeof rotateBlueprint>;
const stock = {
  belt: Infinity,
  belt2: Infinity,
  belt3: Infinity,
  belt4: Infinity,
  belt5: Infinity,
  grav_conduit: Infinity,
  cable: Infinity,
  pipe: Infinity,
  pipe2: Infinity,
  pipe3: Infinity,
  pipe4: Infinity,
};
const flat = { height: () => -100 };
export function connections(bp: Blueprint, ms: Layout["machines"], world: Heightfield, existing?: Obstructed) {
  const cost: Inventory = {};
  const add = (id: ItemId, n = 1) => {
    cost[id] = (cost[id] ?? 0) + n;
  };
  for (const s of bp.structures) add(s.type);
  for (const m of ms) add(MACHINES[m.type].item);
  const belts: BeltState[] = [],
    pipes: PipeState[] = [],
    cables: CableState[] = [];
  const paths: Vec3[][] = [];
  let reason: string | undefined;
  const runs: BeltPath[] = [];
  const blocked: Obstructed = (path, ends) =>
    !!existing?.(path, { from: -1, to: -1 }) || runs.some((other, i) => overlap(path, ends, other, belts[i]!));
  for (const l of bp.belts) {
    const c = checkBelt(world, ms[l.from]!, l.fromPort, ms[l.to]!, l.toPort, belts, stock, 0, l.tier, l.style, blocked);
    if (!c.ok) reason ??= c.reason;
    if (!c.path) continue;
    paths.push(c.path.points);
    runs.push(c.path);
    belts.push({ ...l, id: belts.length, items: [], length: c.path.length, cost: c.cost });
    add(BELT_ITEM[l.tier], c.cost);
  }
  for (const { from: a, to: b, style, grade, aSlot, bSlot } of bp.pipes) {
    const c = checkPipe(world, ms[a]!, ms[b]!, pipes, stock, 0, fluidLookup(ms, pipes), style, grade, { aSlot, bSlot });
    if (!c.ok) reason ??= c.reason;
    if (!c.path) continue;
    paths.push(c.path.points);
    pipes.push({
      a,
      b,
      style,
      grade,
      ...(c.ok ? c.slots : {}),
      id: pipes.length,
      flow: 0,
      length: c.path.length,
      cost: c.cost,
    });
    add(pipeItem(grade), c.cost);
  }
  for (const { a, b } of bp.cables) {
    const c = checkWire(ms[a]!, ms[b]!, cables, stock);
    if (!c.ok) reason ??= c.reason;
    cables.push({ a, b, id: cables.length, cost: c.cost });
    add("cable", c.cost);
  }
  return { reason, cost, paths, belts, pipes, cables };
}
/** Relative lengths on a clear site. planStamp repeats this with the actual terrain under each run. */
export function blueprintCost(bp: Blueprint) {
  return connections(bp, rotateBlueprint(bp, 0, 64, 0, 0).machines, flat).cost;
}
const primary = RECIPES.filter((r, i) => RECIPES.findIndex((v) => v.output === r.output) === i);
export function blueprintTechs(bp: Blueprint, cost = blueprintCost(bp)) {
  const techs = new Set<TechId>();
  for (const r of primary) if (r.tech && cost[r.output]) techs.add(r.tech);
  for (const m of bp.machines) {
    const petro = processOf({ type: m.type, recipe: m.recipe ?? null });
    if (petro?.tech) techs.add(petro.tech);
    if (m.type === "assembler" && (m.recipe === "antimatter" || m.recipe === "fusion_cell")) techs.add("energy");
    if (m.type === "assembler" && m.recipe === "superconductor") techs.add("physics");
    const r =
      m.type === "manufacturer"
        ? manufactureRecipe(m.recipe)
        : m.type === "refinery"
          ? refineRecipe(m.recipe)
          : undefined;
    if (r?.tech) techs.add(r.tech);
  }
  return [...techs];
}
