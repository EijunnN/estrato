import { MINING, PLAYER } from "../../shared/data/constants";
import type { ItemId } from "../../shared/data/items";
import { RESOURCE_NODES } from "../../shared/data/resources";
import { depositRadius, type ResourceNodeSpawn, type WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "./players";

interface MinedDeposit {
  spawn: ResourceNodeSpawn;
  amount: number;
  /** Last integer amount broadcast, to avoid spamming regen updates. */
  sent: number;
}

/** What a deposit yields (ferrite ore, coal…), from the world; null if there is no such deposit. */
export function depositOre(world: WorldGen, id: number): ItemId | null {
  const d = world.deposit(id);
  return d ? RESOURCE_NODES[d.type].item : null;
}

export type MineResult = { ok: false; counted: boolean } | { ok: true; amount: number; item: ItemId };

/**
 * Authoritative state of deposits that have been mined. Pristine deposits are
 * not stored (they're regenerated from the seed); a deposit is forgotten again
 * once it has fully regrown.
 */
export class DepositLedger {
  private readonly mined = new Map<number, MinedDeposit>();

  constructor(private readonly world: WorldGen) {}

  /** What deposit `id` yields. */
  ore(id: number): ItemId | null {
    return depositOre(this.world, id);
  }

  /** [id, amount] for every non-full deposit (sent to joining players). */
  snapshot(): Array<[number, number]> {
    return [...this.mined.values()].map((n) => [n.spawn.id, Math.floor(n.amount)]);
  }

  /** [id, exact amount] for saving. */
  save(): Array<[number, number]> {
    return [...this.mined.values()].map((n) => [n.spawn.id, n.amount]);
  }

  load(list: Array<[number, number]>) {
    for (const [id, amount] of list) {
      const spawn = this.world.deposit(id);
      if (spawn) this.mined.set(id, { spawn, amount, sent: Math.floor(amount) });
    }
  }

  /** Validate and apply one strike. `now` in ms. */
  strike(p: ServerPlayer, nodeId: number, now: number): MineResult | null {
    const node = this.get(nodeId);
    if (!node) return null;
    const cooldownOk = now - p.lastMineAt >= MINING.SWING_INTERVAL * 1000 * 0.8;
    if (cooldownOk) p.lastMineAt = now;
    if (!cooldownOk || !this.inReach(p, node.spawn) || node.amount < 1) return { ok: false, counted: cooldownOk };
    this.mined.set(nodeId, node); // only deposits actually mined are remembered
    node.amount -= MINING.YIELD_PER_HIT;
    node.sent = Math.floor(node.amount);
    return { ok: true, amount: node.sent, item: RESOURCE_NODES[node.spawn.type].item };
  }

  /** Regrow; calls `changed` whenever a deposit's whole amount changes. */
  tick(dt: number, changed: (id: number, amount: number) => void) {
    for (const n of this.mined.values()) {
      const def = RESOURCE_NODES[n.spawn.type];
      n.amount = Math.min(def.capacity, n.amount + def.regenPerSec * dt);
      const whole = Math.floor(n.amount);
      if (whole !== n.sent) {
        n.sent = whole;
        changed(n.spawn.id, whole);
      }
      if (n.amount >= def.capacity) this.mined.delete(n.spawn.id);
    }
  }

  private get(id: number): MinedDeposit | null {
    const known = this.mined.get(id);
    if (known) return known;
    const spawn = this.world.deposit(id);
    if (!spawn) return null;
    const cap = RESOURCE_NODES[spawn.type].capacity;
    return { spawn, amount: cap, sent: cap };
  }

  /** Eye to the closest point of the deposit crust, with slack for latency. */
  private inReach(p: ServerPlayer, d: ResourceNodeSpawn): boolean {
    const eyeY = p.state.y + PLAYER.HEIGHT - PLAYER.EYE_OFFSET;
    const horiz = Math.max(0, Math.hypot(p.state.x - d.x, p.state.z - d.z) - depositRadius(d));
    return Math.hypot(horiz, eyeY - (d.y + 0.3)) <= MINING.REACH + 1.5;
  }
}
