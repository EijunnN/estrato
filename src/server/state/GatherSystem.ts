import { MINING, PICKUP } from "../../shared/data/constants";
import type { ClientMsg } from "../../shared/net/protocol";
import type { BuildDeps } from "../machines/BuildSystem";
import type { TechSystem } from "../tech/TechSystem";
import type { BranchLedger } from "./BranchLedger";
import type { DepositLedger } from "./DepositLedger";
import type { ServerPlayer } from "./players";

const KINDS = ["mine", "pickup", "craft", "cancel"] as const;
type GatherMsg = Extract<ClientMsg, { t: (typeof KINDS)[number] }>;

/** Gathering by hand (mining deposits, picking up branches) and each player's fabrication queue (researched recipes only). */
export class GatherSystem {
  constructor(
    private readonly deposits: DepositLedger,
    private readonly branches: BranchLedger,
    private readonly d: BuildDeps,
    private readonly tech: Pick<TechSystem, "refusal">,
  ) {}

  handles(msg: ClientMsg): msg is GatherMsg {
    return (KINDS as readonly string[]).includes(msg.t);
  }

  handle(p: ServerPlayer, msg: GatherMsg) {
    if (msg.t === "mine" && typeof msg.node === "number") this.mine(p, msg.node);
    else if (msg.t === "pickup" && typeof msg.id === "number") this.pickup(p, msg.id);
    else if (msg.t === "craft" && typeof msg.recipe === "string") {
      const refused = this.tech.refusal(msg.recipe);
      if (refused) return this.d.send(p, { t: "built", ok: false, reason: refused });
      this.craft(p, () => p.queue.enqueue(p.inventory, msg.recipe, Number(msg.count)) > 0);
    } else if (msg.t === "cancel" && typeof msg.slot === "number")
      this.craft(p, () => p.queue.cancel(p.inventory, msg.slot));
  }

  /** Advance fabrication queues; finished items go to their owner. */
  tick(players: Iterable<ServerPlayer>, dt: number) {
    for (const p of players) {
      if (!p.queue.busy) continue;
      const done = p.queue.tick(dt);
      for (const r of done) this.d.give(p, r.output, r.count);
      if (done.length) this.d.send(p, { t: "queue", queue: p.queue.state() });
    }
  }

  private mine(p: ServerPlayer, nodeId: number) {
    const r = this.deposits.strike(p, nodeId, this.d.now());
    if (!r) return;
    // Everyone sees the strike (particles/sfx), even if it yields nothing.
    this.d.broadcast({ t: "hit", player: p.info.id, node: nodeId, ok: r.ok });
    if (!r.ok) return;
    this.d.broadcast({ t: "node", id: nodeId, amount: r.amount });
    this.d.give(p, r.item, MINING.YIELD_PER_HIT);
  }

  private pickup(p: ServerPlayer, id: number) {
    if (!this.branches.take(p, id, this.d.now())) return;
    this.d.broadcast({ t: "taken", id, by: p.info.id });
    this.d.give(p, "branches", PICKUP.BRANCH_YIELD);
  }

  /** Run a queue change; on success sync the inventory and queue to the player. */
  private craft(p: ServerPlayer, change: () => boolean) {
    if (!change()) return;
    this.d.syncInventory(p);
    this.d.send(p, { t: "queue", queue: p.queue.state() });
  }
}
