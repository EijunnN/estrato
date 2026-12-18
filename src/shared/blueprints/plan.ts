import { ITEMS, type ItemId } from "../data/items";
import { BUILD_REACH } from "../data/machines";
import { floorTop, isDeck, isUpright, isWall, STRUCTURE, type StructureState } from "../data/structures";
import { TECH_BY_ID, type TechState, techDone } from "../data/tech";
import { t } from "../i18n/t";
import type { Inventory } from "../net/protocol";
import type { Obstructed } from "../routing/beltCollision";
import type { Vec3 } from "../rules/beltCurve";
import { checkPlacement, type Footprint } from "../rules/placement";
import { snapStructure } from "../rules/structures";
import { isStackable } from "../stacking/stacks";
import type { WorldGen } from "../world/worldgen";
import { type Blueprint, LIMIT } from "./blueprint";
import { blueprintTechs, connections, type Layout, rotateBlueprint } from "./transform";
export interface Site {
  blocked?: Obstructed;
  world: WorldGen;
  structures: Iterable<StructureState>;
  machines: Iterable<Footprint>;
  felled: (id: number) => boolean;
  from: Vec3;
  inventory: Inventory;
  tech: TechState;
  /** May the colony use this recipe? (Alternative recipes: capsules/alts.ts; none: all of them.) */
  alts?(recipe: string): boolean;
}
export type Anchor = Vec3 & { rot: number; fine?: boolean };
export function missing(cost: Inventory, inv: Inventory) {
  const items = [];
  for (const id of Object.keys(cost) as ItemId[]) {
    const n = cost[id]! - (inv[id] ?? 0);
    if (n > 0) items.push(`${n} × ${ITEMS[id].name}`);
  }
  if (items.length) return t("build.missingItems", { list: items.slice(0, 3).join(", ") });
}
function fit(site: Site, layout: Layout, structures: StructureState[], machines: Footprint[], fixedLevel = false) {
  const { world, felled, from } = site;
  const all = [...layout.structures, ...layout.machines];
  if (![layout, ...all].some((p) => Math.hypot(from.x - p.x, from.z - p.z, from.y - p.y) <= BUILD_REACH + 16))
    return t("rules.tooFar");
  // Resolve supports first, regardless of capture or import order. Never let snapping shift a single piece.
  const pending = layout.structures
    .slice()
    .sort((a, b) => a.y - b.y || Number(isUpright(a.type)) - Number(isUpright(b.type)));
  let grounded = false;
  while (pending.length) {
    let error = t("build.noFloorSupport");
    let progressed = false;
    for (const [i, p] of pending.entries()) {
      const at = snapStructure(world, { ...p, from: p, structures, machines, felled, exact: true });
      if (!at.ok) {
        if (i === 0) error = at.reason;
        continue;
      }
      if (Math.hypot(at.x - p.x, at.z - p.z) > 0.01) continue;
      const dy = at.y - p.y;
      if (Math.abs(dy) > 0.01) {
        if (grounded || fixedLevel || Math.abs(dy) >= STRUCTURE.FLOOR - 0.01) continue;
        for (const o of all) o.y += dy;
        layout.y += dy;
      }
      grounded = true;
      structures.push({ ...p, id: -1 - p.id });
      pending.splice(i, 1);
      progressed = true;
      break;
    }
    if (!progressed) return error;
  }
  for (const m of layout.machines) {
    const floor = floorTop(structures, m.x, m.z, m.y);
    const rise = isStackable(m.type) ? m.y - (floor ?? world.height(m.x, m.z)) : 0;
    const at = checkPlacement(world, {
      type: m.type,
      x: m.x,
      z: m.z,
      aimY: m.y,
      rise,
      from: m,
      machines,
      structures,
      felled,
    });
    if (!at.ok) return at.reason;
    const y = at.y ?? world.height(m.x, m.z);
    if ((floor !== undefined && Math.abs(y - m.y) > 0.05) || Math.abs(y - m.y) >= STRUCTURE.FLOOR - 0.01)
      return t("build.noFloorSupport");
    m.y = y;
    machines.push({ ...m, node: null });
  }
}
export function planStamp(bp: Blueprint, a: Anchor, site: Site, floors = 0) {
  // Max offset + snap shift + the full neighbor search radius used by snapStructure.
  const margin = LIMIT.size + STRUCTURE.GRID * 3;
  const nearbySite = (p: { x: number; z: number }) => Math.abs(p.x - a.x) <= margin && Math.abs(p.z - a.z) <= margin;
  const structures = [...site.structures].filter(nearbySite);
  const nearby = structures.filter((s) => isDeck(s.type) && Math.hypot(a.x - s.x, a.z - s.z) < 16);
  const distance = (s: StructureState) => Math.hypot(a.x - s.x, a.z - s.z, a.y - s.y);
  const grid = nearby.sort((l, r) => distance(l) - distance(r))[0];
  // A wall-only selection has no deck center. Translate its pivot to the closest parallel edge.
  const origin =
    a.fine && !bp.structures.length
      ? { x: Math.round(a.x * 2) / 2, z: Math.round(a.z * 2) / 2 }
      : grid && { x: grid.x, z: grid.z };
  const first = bp.structures[0];
  if (origin && first && isWall(first.type) && !bp.structures.some((o) => isDeck(o.type))) {
    const part = rotateBlueprint(bp, 0, 0, 0, a.rot).structures[0]!;
    origin.x += (Math.round(Math.sin(part.rot)) * STRUCTURE.GRID) / 2 - part.x;
    origin.z += (Math.round(Math.cos(part.rot)) * STRUCTURE.GRID) / 2 - part.z;
  }
  const machines = [...site.machines].filter(nearbySite);
  let layout = rotateBlueprint(bp, a.x, a.y, a.z, a.rot, origin);
  let request = a;
  if (floors) {
    // Move relative to the actual slab, never to a ray hit on the lower terrain beside it.
    const deck = floorTop(structures, layout.x, layout.z, a.y);
    if (deck === undefined) fit(site, layout, structures.slice(), machines.slice());
    const y = (deck ?? layout.y) + floors * STRUCTURE.FLOOR;
    request = { ...a, y };
    layout = rotateBlueprint(bp, a.x, y, a.z, a.rot, origin);
  }
  const collision = fit(site, layout, structures, machines, floors !== 0);
  const links = connections(bp, layout.machines, site.world, site.blocked);
  const tech = blueprintTechs(bp, links.cost).find((t) => !techDone(site.tech, t));
  const locked = bp.machines.find((m) => m.recipe && site.alts && !site.alts(m.recipe));
  const reason = tech
    ? t("build.researchFirst", { name: TECH_BY_ID[tech].name })
    : locked
      ? t("build.needAlt")
      : (collision ?? links.reason ?? missing(links.cost, site.inventory));
  return { ...layout, ...links, reason, request };
}
