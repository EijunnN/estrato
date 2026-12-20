import { MACHINES } from "../../shared/data/machines";
import { pieceBlocks, roadHit, roadProfile } from "../../shared/freight/corridor";
import type { MachineState } from "../../shared/net/protocol";
import { type RailPath, railEnd, railPath } from "../../shared/trains/railCurve";
import { treeInTheWay } from "../../shared/world/vegetation";
import type { BuildDeps } from "../machines/buildDeps";
import type { RailNet } from "../trains/RailNet";

type Site = Pick<MachineState, "x" | "z">;
function clearance(p: Site, a: Site, b: Site) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)));
  return Math.hypot(p.x - a.x - t * x, p.z - a.z - t * z);
}
function side(p: Site, a: Site, b: Site) {
  return (p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x);
}
/** Keep the direct corridor clear. Refuse ambiguous at-grade road crossings before charging. */
export function blockedRoad(
  a: MachineState,
  b: MachineState,
  all: Map<number, MachineState>,
  d: BuildDeps,
  rails: RailNet,
) {
  const r = roadProfile(a, b, d.world);
  for (const rail of rails.all.values()) {
    const from = all.get(rail.a),
      to = all.get(rail.b);
    if (
      from &&
      to &&
      crossesTrack(r, railPath(railEnd(from, rail.aPort, d.world), railEnd(to, rail.bPort, d.world), d.world))
    )
      return true;
  }
  for (const s of d.roadSites?.() ?? []) if (pieceBlocks(r, s)) return true;
  for (let i = 0; i <= r.n * 2; i++) {
    const u = (i * r.step) / 2;
    if (treeInTheWay(d.world, r.x + u * r.sin, r.z + u * r.cos, 2.95, d.felledTree)) return true;
  }
  for (const m of all.values()) {
    const y = m.y ?? d.world.height(m.x, m.z);
    if (m !== a && m !== b && roadHit(r, m, y, y + MACHINES[m.type].height, MACHINES[m.type].radius)) return true;
    const end = m.road && all.get(m.road.to);
    if (!end) continue;
    if (side(m, a, b) * side(end, a, b) < 0 && side(a, m, end) * side(b, m, end) < 0) return true;
    if (clearance(a, m, end) < 5.5 || (clearance(b, m, end) < 5.5 && end !== b)) return true;
  }
  return false;
}
export function connected(id: number, all: Map<number, MachineState>) {
  for (const s of all.values())
    if (
      (s.road && (s.id === id || s.road.to === id)) ||
      (s.freight?.service && (s.id === id || (s.freight.service.kind !== "dig" && s.freight.service.target === id)))
    )
      return true;
  return false;
}

export function crossesTrack(r: ReturnType<typeof roadProfile>, path: RailPath) {
  return path.points.some((p) => roadHit(r, p, p.y - 0.82, p.y + 4.6, 1.55));
}
