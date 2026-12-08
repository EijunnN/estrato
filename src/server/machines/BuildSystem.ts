import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES } from "../../shared/data/machines";
import type { ClientMsg, MachineState, ServerMsg } from "../../shared/net/protocol";
import { checkPlacement } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "../state/players";
import { TreeLedger } from "../state/TreeLedger";
import { MachineSim } from "./MachineSim";

export interface BuildDeps {
  world: WorldGen;
  now(): number;
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  /** Add items (clamped to the cap); returns how many fit. */
  give(p: ServerPlayer, item: ItemId, count: number): number;
  syncInventory(p: ServerPlayer): void;
}

type BuildMsg = Extract<ClientMsg, { t: "build" | "ghost" | "mark" | "machine" | "chop" }>;
const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
/** Players use machines from this far beyond the footprint. */
const USE_REACH = 4.5;

/**
 * Everything a player builds or changes in the world beyond mining: placing
 * machines (validated with the same rules as the client's ghost), sharing build
 * previews and pings with teammates, using machines, and felling trees.
 */
export class BuildSystem {
  readonly machines = new MachineSim();
  readonly trees: TreeLedger;
  private readonly lastGhost = new Map<number, number>();
  private readonly lastMark = new Map<number, number>();

  constructor(private readonly d: BuildDeps) {
    this.trees = new TreeLedger(d.world);
  }

  handles(msg: ClientMsg): msg is BuildMsg {
    return msg.t === "build" || msg.t === "ghost" || msg.t === "mark" || msg.t === "machine" || msg.t === "chop";
  }

  handle(p: ServerPlayer, msg: BuildMsg) {
    const id = p.info.id;
    const now = this.d.now();
    if (msg.t === "build" && finite(msg.x, msg.z, msg.rot)) this.build(p, msg.item, msg.x, msg.z, msg.rot);
    else if (msg.t === "ghost" && now - (this.lastGhost.get(id) ?? 0) > 50) {
      this.lastGhost.set(id, now);
      const item = msg.item && MACHINE_FOR_ITEM[msg.item] ? msg.item : null;
      if (item === null || finite(msg.x, msg.z, msg.rot))
        this.d.broadcast({ t: "ghost", player: id, item, x: msg.x, z: msg.z, rot: msg.rot, ok: !!msg.ok });
    } else if (msg.t === "mark" && finite(msg.x, msg.y, msg.z) && now - (this.lastMark.get(id) ?? 0) > 800) {
      this.lastMark.set(id, now);
      this.d.broadcast({ t: "mark", player: id, x: msg.x, y: msg.y, z: msg.z });
    } else if (msg.t === "machine" && typeof msg.id === "number") this.use(p, msg.id, msg.op, msg.item);
    else if (msg.t === "chop" && typeof msg.tree === "number") this.chop(p, msg.tree);
  }

  leave(p: ServerPlayer) {
    this.d.broadcast({ t: "ghost", player: p.info.id, item: null, x: 0, z: 0, rot: 0, ok: false });
  }

  tick(dt: number) {
    const changed = this.machines.tick(dt);
    if (changed.length) this.d.broadcast({ t: "machines", list: changed });
  }

  private build(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number) {
    const type = MACHINE_FOR_ITEM[item];
    const fail = (reason: string) => this.d.send(p, { t: "built", ok: false, reason });
    if (!type) return fail("Eso no se puede construir");
    if ((p.inventory[item] ?? 0) < 1) return fail(`No tienes ${ITEMS[item].name}`);
    const at = checkPlacement(this.d.world, {
      type,
      x,
      z,
      from: p.state,
      machines: this.machines.all.values(),
      felled: (t) => this.trees.felled.has(t),
    });
    if (!at.ok) return fail(at.reason);
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    const m = this.machines.add(type, at.x, at.z, rot, p.info.hue, at.node);
    this.d.syncInventory(p);
    this.d.send(p, { t: "built", ok: true });
    this.d.broadcast({ t: "machines", list: [m] });
  }

  private use(p: ServerPlayer, id: number, op: string, item?: ItemId) {
    const m = this.machines.all.get(id);
    if (!m || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH) return;
    if (op === "take" && m.type === "extractor") {
      m.stored -= this.d.give(p, "ferrite_ore", Math.floor(m.stored));
    } else if (op === "fuel" && m.type === "generator" && item && ITEMS[item].fuelMJ) {
      const n = Math.min(p.inventory[item] ?? 0, MACHINES.generator.capacity - this.machines.fuelCount(m));
      if (n <= 0) return;
      p.inventory[item] = (p.inventory[item] ?? 0) - n;
      m.fuel[item] = (m.fuel[item] ?? 0) + n;
      this.d.syncInventory(p);
    } else if (op === "dismantle") {
      this.dismantle(p, m);
      return;
    } else return;
    this.machines.touch(m.id);
  }

  /** Back into the kit: the machine and whatever it held go to the player. */
  private dismantle(p: ServerPlayer, m: MachineState) {
    this.machines.remove(m.id);
    this.d.broadcast({ t: "unmachine", id: m.id });
    this.d.give(p, MACHINES[m.type].item, 1);
    if (m.stored >= 1) this.d.give(p, "ferrite_ore", Math.floor(m.stored));
    for (const [f, n] of Object.entries(m.fuel) as [ItemId, number][]) if (n > 0) this.d.give(p, f, n);
  }

  private chop(p: ServerPlayer, tree: number) {
    const r = this.trees.chop(p, tree, this.d.now());
    if (!r) return;
    this.d.broadcast({ t: "chopped", tree, player: p.info.id, hits: r.hits, felled: r.felled });
    if (r.felled) this.d.give(p, "logs", r.logs);
  }
}
