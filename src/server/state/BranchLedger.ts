import { PICKUP } from "../../shared/data/constants";
import type { WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "./players";

/** Authoritative record of collected branch piles and when they grow back. */
export class BranchLedger {
  /** Branch id → room time (ms) when it grows back. */
  private readonly taken = new Map<number, number>();

  constructor(private readonly world: WorldGen) {}

  ids(): number[] {
    return [...this.taken.keys()];
  }

  /** [id, ms until it grows back] for saving. */
  save(now: number): Array<[number, number]> {
    return [...this.taken].map(([id, at]) => [id, Math.max(0, at - now)]);
  }

  load(list: Array<[number, number]>, now: number) {
    for (const [id, left] of list) this.taken.set(id, now + left);
  }

  /** True if the player may take this pile now (and marks it taken). */
  take(p: ServerPlayer, id: number, now: number): boolean {
    const b = this.world.branch(id);
    if (!b || this.taken.has(id)) return false;
    if (Math.hypot(p.state.x - b.x, p.state.z - b.z) > PICKUP.REACH + 1.5) return false;
    if (Math.abs(p.state.y - b.y) > 3) return false;
    this.taken.set(id, now + PICKUP.BRANCH_RESPAWN * 1000);
    return true;
  }

  /** Ids that grew back since the last call. */
  regrow(now: number): number[] {
    const back: number[] = [];
    for (const [id, at] of this.taken) if (now >= at) back.push(id);
    for (const id of back) this.taken.delete(id);
    return back;
  }
}
