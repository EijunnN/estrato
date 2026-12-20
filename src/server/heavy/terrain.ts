import { WORLD } from "../../shared/data/constants";
import { MACHINES } from "../../shared/data/machines";
import { pieceBlocks, traceProfiles } from "../../shared/freight/corridor";
import { distance, type Point } from "../../shared/freight/fleet";
import { treeInTheWay } from "../../shared/world/vegetation";
import type { BuildDeps } from "../machines/buildDeps";
import type { MachineSim } from "../machines/MachineSim";

export function passable(path: Point[], from: number, to: number, sim: MachineSim, d: BuildDeps) {
  const spans = traceProfiles(path, d.world);
  for (const s of d.roadSites?.() ?? []) if (spans.some((span) => pieceBlocks(span, s))) return false;
  const obstacles = [...sim.all.values()].filter((m) => m.id !== from && m.id !== to);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      len = distance(a, b);
    if (len > 24) return false;
    let y = d.world.height(a.x, a.z);
    const n = Math.ceil(len / 2);
    for (let j = 1; j <= n; j++) {
      const x = a.x + ((b.x - a.x) * j) / n,
        z = a.z + ((b.z - a.z) * j) / n;
      const h = d.world.height(x, z);
      if (
        h < WORLD.SEA_LEVEL - 0.25 ||
        Math.abs(h - y) > (0.6 * len) / n ||
        treeInTheWay(d.world, x, z, 1.9, d.felledTree)
      )
        return false;
      y = h;
      if (obstacles.some((m) => distance(m, { x, z }) < MACHINES[m.type].radius + 1.9 && (m.y ?? h) < h + 4))
        return false;
    }
  }
  return true;
}
