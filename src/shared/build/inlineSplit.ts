import { beltTier } from "../data/ports";
import type { StructureState } from "../data/structures";
import { t } from "../i18n/t";
import type { BeltState, MachineState } from "../net/protocol";
import { type Obstructed, overlap } from "../routing/beltCollision";
import { routePath } from "../routing/route";
import { type BeltPath, beltPath, pointAt } from "../rules/beltCurve";
import { checkBelt, portEnd } from "../rules/belts";
import { checkPlacement } from "../rules/placement";
import type { WorldGen } from "../world/worldgen";
export type Router = "splitter" | "smart_splitter" | "merger";
export const isRouter = (s: unknown): s is Router => s === "splitter" || s === "smart_splitter" || s === "merger";
export function onPath(path: BeltPath, at: number) {
  const pos = { x: 0, y: 0, z: 0 },
    dir = { ...pos };
  pointAt(path, at * path.length, pos, dir);
  return { ...pos, rot: Math.atan2(dir.x, dir.z) };
}
interface Site {
  blocked?: Obstructed;
  world: WorldGen;
  machines: Map<number, MachineState>;
  structures: Iterable<StructureState>;
  felled: (id: number) => boolean;
  from: { x: number; z: number };
}
export function splitPlan(site: Site, b: BeltState, type: Router, at: number) {
  const { world, machines } = site;
  const a = machines.get(b.from),
    z = machines.get(b.to);
  if (!a || !z || !Number.isFinite(at)) return t("build.invalidBelt");
  const start = portEnd(a, b.fromPort, world),
    end = portEnd(z, b.toPort, world);
  if (!start || !end) return t("build.invalidPort");
  const path = routePath(start, end, world, b.style) ?? beltPath(start, end, world);
  if (Math.min(at, 1 - at) * path.length < 2) return t("build.leaveTwoMeters");
  const { x, y, z: pz, rot } = onPath(path, at);
  const spot = checkPlacement(world, { ...site, type, x, z: pz, aimY: y - 0.9, machines: machines.values() });
  if (!spot.ok) return spot.reason;
  const mid = { id: -1, type, x, z: pz, y: spot.y, rot };
  const tier = beltTier(b.tier);
  const unlimited = {
    belt: Infinity,
    belt2: Infinity,
    belt3: Infinity,
    belt4: Infinity,
    belt5: Infinity,
    grav_conduit: Infinity,
  };
  const first = checkBelt(world, a, b.fromPort, mid, 0, [], unlimited, 0, tier, b.style, site.blocked);
  if (!first.ok) return first.reason;
  const last = checkBelt(
    world,
    mid,
    type === "merger" ? 3 : 1,
    z,
    b.toPort,
    [],
    unlimited,
    0,
    tier,
    b.style,
    site.blocked,
  );
  if (!last.ok) return last.reason;
  if (overlap(first.path, first, last.path, last)) return t("rules.beltCollision");
  return { mid, first, last, delta: first.cost + last.cost - b.cost };
}
export function redistribute(old: BeltState, a: BeltState, b: BeltState, at: number) {
  const cut = old.length * at;
  for (const item of old.items) {
    const left = item.d < cut;
    const dest = left ? a : b;
    const fraction = left ? item.d / cut : (item.d - cut) / (old.length - cut);
    dest.items.push({ ...item, d: Math.min(1, Math.max(0, fraction)) * dest.length });
  }
}
