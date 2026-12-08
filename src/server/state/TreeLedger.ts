import { CHOP, MINING } from "../../shared/data/constants";
import { decodeKey, treeChunkKey } from "../../shared/world/ids";
import { TRUNK_RADIUS, type TreeSpawn } from "../../shared/world/vegetation";
import type { WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "./players";

export type ChopResult =
  | { felled: false; hits: number }
  | { felled: true; hits: number; logs: number; branches: number };

/** Hits needed to fell a tree (bigger trees take longer). */
export const hitsToFell = (t: Pick<TreeSpawn, "scale">) => Math.max(3, Math.round(CHOP.HITS * t.scale));
export const logsFrom = (t: Pick<TreeSpawn, "species" | "scale">) =>
  Math.max(1, Math.round(CHOP.LOGS[t.species] * t.scale));
export const branchesFrom = (t: Pick<TreeSpawn, "species" | "scale">) =>
  Math.max(2, Math.round(CHOP.BRANCHES[t.species] * t.scale));

/** Authoritative record of chopped and felled trees. Felled trees never come back. */
export class TreeLedger {
  readonly felled = new Set<number>();
  private readonly hits = new Map<number, number>();

  constructor(private readonly world: WorldGen) {}

  tree(id: number): TreeSpawn | undefined {
    const [cx, cz] = decodeKey(treeChunkKey(id));
    return this.world.vegetationChunk(cx, cz).trees.find((t) => t.id === id);
  }

  /** Validate and apply one strike of the pick on a trunk. `now` in ms. */
  chop(p: ServerPlayer, id: number, now: number): ChopResult | null {
    const t = this.tree(id);
    if (!t || this.felled.has(id) || TRUNK_RADIUS[t.species] <= 0) return null;
    if (now - p.lastMineAt < MINING.SWING_INTERVAL * 1000 * 0.8) return null;
    if (Math.hypot(p.state.x - t.x, p.state.z - t.z) > CHOP.REACH + TRUNK_RADIUS[t.species] * t.scale + 1) return null;
    p.lastMineAt = now;
    const hits = (this.hits.get(id) ?? 0) + 1;
    if (hits < hitsToFell(t)) {
      this.hits.set(id, hits);
      return { felled: false, hits };
    }
    this.hits.delete(id);
    this.felled.add(id);
    return { felled: true, hits, logs: logsFrom(t), branches: branchesFrom(t) };
  }
}
