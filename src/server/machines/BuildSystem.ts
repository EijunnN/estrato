import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES, machineFor } from "../../shared/data/machines";
import type { ClientMsg, MachineState, ServerMsg } from "../../shared/net/protocol";
import { checkPlacement } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "../state/players";
import { TreeLedger } from "../state/TreeLedger";
import { MachineSim } from "./MachineSim";
import { WireSystem } from "./WireSystem";

export interface BuildDeps {
  world: WorldGen;
  now(): number;
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  /** Add items (clamped to the cap); returns how many fit. */
  give(p: ServerPlayer, item: ItemId, count: number): number;
  /** True if all these items would fit in the player's inventory. */
  fits(p: ServerPlayer, items: Array<[ItemId, number]>): boolean;
  syncInventory(p: ServerPlayer): void;
}

const KINDS = ["build", "ghost", "mark", "machine", "chop", "wire", "wirePole", "unwire"] as const;
type BuildMsg = Extract<ClientMsg, { t: (typeof KINDS)[number] }>;
const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
/** Players use machines from this far beyond the footprint. */
const USE_REACH = 4.5;

/**
 * Everything a player builds or changes in the world beyond mining: placing
 * machines (validated with the same rules as the client's ghost), sharing build
 * previews and pings with teammates, wiring and using machines, and felling trees.
 */
export class BuildSystem {
  readonly machines = new MachineSim();
  readonly trees: TreeLedger;
  private readonly wires: WireSystem;
  private readonly lastGhost = new Map<number, number>();
  private readonly lastMark = new Map<number, number>();

  constructor(private readonly d: BuildDeps) {
    this.trees = new TreeLedger(d.world);
    this.wires = new WireSystem(this.machines, d, (p, item, x, z, rot) => this.place(p, item, x, z, rot));
  }

  handles(msg: ClientMsg): msg is BuildMsg {
    return (KINDS as readonly string[]).includes(msg.t);
  }

  handle(p: ServerPlayer, msg: BuildMsg) {
    const id = p.info.id;
    const now = this.d.now();
    if (msg.t === "build" && isItemId(msg.item) && finite(msg.x, msg.z, msg.rot))
      this.build(p, msg.item, msg.x, msg.z, msg.rot);
    else if (msg.t === "ghost" && now - (this.lastGhost.get(id) ?? 0) > 50) {
      this.lastGhost.set(id, now);
      const item = machineFor(msg.item) ? msg.item : null;
      if (item === null || finite(msg.x, msg.z, msg.rot))
        this.d.broadcast({ t: "ghost", player: id, item, x: msg.x, z: msg.z, rot: msg.rot, ok: !!msg.ok });
    } else if (msg.t === "mark" && finite(msg.x, msg.y, msg.z) && now - (this.lastMark.get(id) ?? 0) > 800) {
      this.lastMark.set(id, now);
      this.d.broadcast({ t: "mark", player: id, x: msg.x, y: msg.y, z: msg.z });
    } else if (msg.t === "machine" && typeof msg.id === "number") this.use(p, msg.id, msg.op, msg.item);
    else if (msg.t === "chop" && typeof msg.tree === "number") this.chop(p, msg.tree);
    else if (msg.t === "wire" && finite(msg.a, msg.b)) this.wires.wire(p, msg.a, msg.b);
    else if (msg.t === "wirePole" && finite(msg.from, msg.x, msg.z, msg.rot))
      this.wires.wirePole(p, msg.from, msg.x, msg.z, msg.rot);
    else if (msg.t === "unwire" && finite(msg.cable)) this.wires.unwire(p, msg.cable);
  }

  leave(p: ServerPlayer) {
    this.d.broadcast({ t: "ghost", player: p.info.id, item: null, x: 0, z: 0, rot: 0, ok: false });
  }

  tick(dt: number) {
    const changed = this.machines.tick(dt);
    if (changed.length) this.d.broadcast({ t: "machines", list: changed });
  }

  private build(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number) {
    const m = this.place(p, item, x, z, rot);
    if (typeof m === "string") this.d.send(p, { t: "built", ok: false, reason: m });
    else this.d.send(p, { t: "built", ok: true });
  }

  /** Place a machine kit (validated like the client's ghost); returns it, or why not. */
  private place(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number): MachineState | string {
    const type = machineFor(item);
    if (!type) return "Eso no se puede construir";
    if ((p.inventory[item] ?? 0) < 1) return `No tienes ${ITEMS[item].name}`;
    const at = checkPlacement(this.d.world, {
      type,
      x,
      z,
      from: p.state,
      machines: this.machines.all.values(),
      felled: (t) => this.trees.felled.has(t),
    });
    if (!at.ok) return at.reason;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    const m = this.machines.add(type, at.x, at.z, rot, p.info.hue, at.node);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "machines", list: [m] });
    return m;
  }

  private use(p: ServerPlayer, id: number, op: string, item?: ItemId) {
    const m = this.machines.all.get(id);
    if (!m || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH) return;
    if (op === "take" && m.type === "extractor") {
      m.stored -= this.d.give(p, "ferrite_ore", Math.floor(m.stored));
    } else if (op === "fuel" && m.type === "generator" && isItemId(item) && ITEMS[item].fuelMJ) {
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

  /** Back into the kit: the machine, whatever it held and its cables go to the player (all of it, or nothing). */
  private dismantle(p: ServerPlayer, m: MachineState) {
    const back: Array<[ItemId, number]> = [[MACHINES[m.type].item, 1]];
    const cable = this.machines.cablesOf(m.id).reduce((n, c) => n + c.cost, 0);
    if (cable > 0) back.push(["cable", cable]);
    if (m.stored >= 1) back.push(["ferrite_ore", Math.floor(m.stored)]);
    for (const [f, n] of Object.entries(m.fuel) as [ItemId, number][]) if (n > 0) back.push([f, n]);
    if (!this.d.fits(p, back))
      return this.d.send(p, { t: "built", ok: false, reason: "Inventario lleno: no cabe lo que devuelve" });
    this.wires.cutAll(m.id);
    this.machines.remove(m.id);
    this.d.broadcast({ t: "unmachine", id: m.id });
    for (const [item, n] of back) this.d.give(p, item, n);
  }

  private chop(p: ServerPlayer, tree: number) {
    const r = this.trees.chop(p, tree, this.d.now());
    if (!r) return;
    this.d.broadcast({ t: "chopped", tree, player: p.info.id, hits: r.hits, felled: r.felled });
    if (!r.felled) return;
    this.d.give(p, "logs", r.logs);
    this.d.give(p, "branches", r.branches);
  }
}
