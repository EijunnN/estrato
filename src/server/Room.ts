import { MINING, NET, PICKUP } from "../shared/data/constants";
import type { ItemId } from "../shared/data/items";
import { decodeClientState, encodeSnapshot, type ServerMsg, type SnapshotEntry } from "../shared/net/protocol";
import { roomSeed } from "../shared/util/math";
import { WorldGen } from "../shared/world/worldgen";
import { BuildSystem } from "./machines/BuildSystem";
import { BranchLedger } from "./state/BranchLedger";
import { CraftQueue } from "./state/CraftQueue";
import { DepositLedger } from "./state/DepositLedger";
import { PlayerIds, type ServerPlayer, sanitizeHue, sanitizeName } from "./state/players";
import { type GameSocket, type Publisher, parseClientMsg } from "./types";

const INVENTORY_CAP = 999;

/**
 * One co-op session over an infinite procedural world. The world itself is
 * regenerated on demand from the seed; the room only stores *changes* (mined
 * deposits, collected branches, inventories). Authoritative for those; relays
 * player movement (client-authoritative for now, sanity-checked).
 */
export class Room {
  readonly topic: string;
  readonly seed: number;
  private readonly world: WorldGen;
  private readonly players = new Map<number, ServerPlayer>();
  private readonly deposits: DepositLedger;
  private readonly branches: BranchLedger;
  private readonly build: BuildSystem;
  private readonly ids = new PlayerIds();
  private readonly startedAt = performance.now();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    readonly name: string,
    private readonly pub: Publisher,
  ) {
    this.topic = `room:${name}`;
    this.seed = roomSeed(name);
    this.world = new WorldGen(this.seed);
    this.deposits = new DepositLedger(this.world);
    this.branches = new BranchLedger(this.world);
    this.build = new BuildSystem({
      world: this.world,
      now: () => this.now(),
      send: (p, m) => this.send(p, m),
      broadcast: (m) => this.broadcast(m),
      give: (p, item, n) => this.give(p, item, n),
      syncInventory: (p) => this.send(p, { t: "inv", inventory: p.inventory }),
    });
    this.timer = setInterval(() => this.tick(1 / NET.SNAPSHOT_HZ), 1000 / NET.SNAPSHOT_HZ);
  }

  get size() {
    return this.players.size;
  }

  now() {
    return performance.now() - this.startedAt;
  }

  /** Returns false if the room is full. */
  add(ws: GameSocket): boolean {
    if (this.players.size >= NET.MAX_PLAYERS_PER_ROOM) return false;
    const id = this.ids.alloc((i) => this.players.has(i));
    ws.data.playerId = id;
    const a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * 3;
    const z = Math.sin(a) * 3;
    const state = { x, y: this.world.height(x, z), z, yaw: 0, pitch: 0, flags: 0 };
    const info = { id, name: `Pionero ${id}`, hue: 30 };
    this.players.set(id, { ws, info, state, joined: false, lastMineAt: 0, inventory: {}, queue: new CraftQueue() });
    return true;
  }

  remove(ws: GameSocket) {
    const p = this.players.get(ws.data.playerId);
    if (!p) return;
    this.players.delete(ws.data.playerId);
    ws.unsubscribe(this.topic);
    if (!p.joined) return;
    this.build.leave(p);
    this.broadcast({ t: "leave", id: p.info.id });
  }

  onBinary(ws: GameSocket, data: Uint8Array) {
    const p = this.players.get(ws.data.playerId);
    if (!p?.joined) return;
    const s = decodeClientState(data);
    if (!s) return;
    const ground = this.world.height(s.x, s.z); // keep players roughly on/above the ground
    if (s.y < ground - 2) s.y = ground;
    p.state = s;
  }

  onText(ws: GameSocket, raw: string) {
    const p = this.players.get(ws.data.playerId);
    const msg = p ? parseClientMsg(raw) : null;
    if (!p || !msg) return;
    if (msg.t === "hello") return this.hello(p, msg.name, msg.hue);
    if (msg.t === "ping") return this.send(p, { t: "pong", id: msg.id, time: this.now() });
    if (!p.joined) return;
    if (this.build.handles(msg)) return this.build.handle(p, msg);
    if (msg.t === "mine" && typeof msg.node === "number") this.mine(p, msg.node);
    if (msg.t === "pickup" && typeof msg.id === "number") this.pickup(p, msg.id);
    if (msg.t === "craft" && typeof msg.recipe === "string")
      this.craft(p, () => p.queue.enqueue(p.inventory, msg.recipe, Number(msg.count)) > 0);
    if (msg.t === "cancel" && typeof msg.slot === "number") this.craft(p, () => p.queue.cancel(p.inventory, msg.slot));
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  // ------------------------------------------------------------------ actions
  private hello(p: ServerPlayer, rawName: unknown, rawHue: unknown) {
    if (p.joined) return;
    p.info = { id: p.info.id, name: sanitizeName(rawName, p.info.name), hue: sanitizeHue(rawHue) };
    p.joined = true;
    this.send(p, {
      t: "welcome",
      id: p.info.id,
      room: this.name,
      seed: this.seed,
      time: this.now(),
      players: [...this.players.values()].filter((o) => o.joined && o !== p).map((o) => o.info),
      nodes: this.deposits.snapshot(),
      taken: this.branches.ids(),
      inventory: p.inventory,
      machines: [...this.build.machines.all.values()],
      felled: [...this.build.trees.felled],
    });
    // Subscribe after the welcome so the joining player doesn't get their own join event.
    this.broadcast({ t: "join", player: p.info });
    p.ws.subscribe(this.topic);
  }

  private mine(p: ServerPlayer, nodeId: number) {
    const r = this.deposits.strike(p, nodeId, this.now());
    if (!r) return;
    // Everyone sees the strike (particles/sfx), even if it yields nothing.
    this.broadcast({ t: "hit", player: p.info.id, node: nodeId, ok: r.ok });
    if (!r.ok) return;
    this.broadcast({ t: "node", id: nodeId, amount: r.amount });
    this.give(p, r.item, MINING.YIELD_PER_HIT);
  }

  private pickup(p: ServerPlayer, id: number) {
    if (!this.branches.take(p, id, this.now())) return;
    this.broadcast({ t: "taken", id, by: p.info.id });
    this.give(p, "branches", PICKUP.BRANCH_YIELD);
  }

  /** Run a queue change; on success sync the inventory and queue to the player. */
  private craft(p: ServerPlayer, change: () => boolean) {
    if (!change()) return;
    this.send(p, { t: "inv", inventory: p.inventory });
    this.send(p, { t: "queue", queue: p.queue.state() });
  }

  /** Returns how many fit under the cap. */
  private give(p: ServerPlayer, item: ItemId, count: number): number {
    const have = p.inventory[item] ?? 0;
    const n = Math.max(0, Math.min(count, INVENTORY_CAP - have));
    p.inventory[item] = have + n;
    this.send(p, { t: "inv", inventory: p.inventory });
    return n;
  }

  private tick(dt: number) {
    this.deposits.tick(dt, (id, amount) => this.broadcast({ t: "node", id, amount }));
    const back = this.branches.regrow(this.now());
    if (back.length) this.broadcast({ t: "respawn", ids: back });
    for (const p of this.players.values()) {
      if (!p.queue.busy) continue;
      const done = p.queue.tick(dt);
      for (const r of done) this.give(p, r.output, r.count);
      if (done.length) this.send(p, { t: "queue", queue: p.queue.state() });
    }
    this.build.tick(dt);
    const entries: SnapshotEntry[] = [];
    for (const p of this.players.values()) if (p.joined) entries.push({ id: p.info.id, ...p.state });
    if (entries.length > 1) this.pub.publish(this.topic, encodeSnapshot(this.now(), entries));
  }

  private send(p: ServerPlayer, msg: ServerMsg) {
    p.ws.send(JSON.stringify(msg));
  }

  private broadcast(msg: ServerMsg) {
    this.pub.publish(this.topic, JSON.stringify(msg));
  }
}
