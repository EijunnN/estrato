import { MINING, NET, PICKUP, PLAYER } from "../shared/constants";
import { RESOURCE_NODES, type ItemId } from "../shared/items";
import { roomSeed } from "../shared/math";
import {
  decodeClientState,
  encodeSnapshot,
  type ClientMsg,
  type Inventory,
  type PlayerInfo,
  type PlayerNetState,
  type ServerMsg,
  type SnapshotEntry,
} from "../shared/protocol";
import { depositRadius, WorldGen, type ResourceNodeSpawn } from "../shared/worldgen";
import type { GameSocket, Publisher } from "./types";

interface ServerPlayer {
  ws: GameSocket;
  info: PlayerInfo;
  state: PlayerNetState;
  joined: boolean;
  lastMineAt: number;
  inventory: Inventory;
}

interface ServerNode {
  spawn: ResourceNodeSpawn;
  amount: number;
  /** Last integer amount broadcast, to avoid spamming regen updates. */
  sentAmount: number;
}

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
  /** Only deposits that have been mined (and are still regenerating). */
  private readonly nodes = new Map<number, ServerNode>();
  /** Branch id → room time (ms) when it grows back. */
  private readonly takenBranches = new Map<number, number>();
  private nextId = 1;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly startedAt = performance.now();

  constructor(readonly name: string, private readonly pub: Publisher) {
    this.topic = `room:${name}`;
    this.seed = roomSeed(name);
    this.world = new WorldGen(this.seed);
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
    const id = this.allocId();
    ws.data.playerId = id;
    const spawnAngle = Math.random() * Math.PI * 2;
    const sx = Math.cos(spawnAngle) * 3;
    const sz = Math.sin(spawnAngle) * 3;
    this.players.set(id, {
      ws,
      info: { id, name: `Pionero ${id}`, hue: 30 },
      state: { x: sx, y: this.world.height(sx, sz), z: sz, yaw: 0, pitch: 0, flags: 0 },
      joined: false,
      lastMineAt: 0,
      inventory: {},
    });
    return true;
  }

  remove(ws: GameSocket) {
    const p = this.players.get(ws.data.playerId);
    if (!p) return;
    this.players.delete(ws.data.playerId);
    ws.unsubscribe(this.topic);
    if (p.joined) this.broadcast({ t: "leave", id: p.info.id });
  }

  onBinary(ws: GameSocket, data: Uint8Array) {
    const p = this.players.get(ws.data.playerId);
    if (!p?.joined) return;
    const s = decodeClientState(data);
    if (!s) return;
    // Sanity: keep players inside the world and roughly on/above the ground.
    const ground = this.world.height(s.x, s.z);
    if (s.y < ground - 2) s.y = ground;
    p.state = s;
  }

  onText(ws: GameSocket, raw: string) {
    const p = this.players.get(ws.data.playerId);
    if (!p) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    switch (msg.t) {
      case "hello":
        return this.handleHello(p, msg.name, msg.hue);
      case "mine":
        return this.handleMine(p, msg.node);
      case "pickup":
        return this.handlePickup(p, msg.id);
      case "ping":
        return this.send(p, { t: "pong", id: msg.id, time: this.now() });
    }
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  // ------------------------------------------------------------------

  private handleHello(p: ServerPlayer, rawName: unknown, rawHue: unknown) {
    if (p.joined) return;
    const name = String(rawName ?? "").replace(/[^\p{L}\p{N} _\-.]/gu, "").trim().slice(0, NET.MAX_NAME_LEN);
    const hue = Number.isFinite(rawHue) ? ((Number(rawHue) % 360) + 360) % 360 : 30;
    p.info = { id: p.info.id, name: name || p.info.name, hue };
    p.joined = true;

    this.send(p, {
      t: "welcome",
      id: p.info.id,
      room: this.name,
      seed: this.seed,
      time: this.now(),
      players: [...this.players.values()].filter((o) => o.joined && o !== p).map((o) => o.info),
      nodes: [...this.nodes.values()].map((n) => [n.spawn.id, Math.floor(n.amount)]),
      taken: [...this.takenBranches.keys()],
      inventory: p.inventory,
    });
    // Subscribe after the welcome so the joining player doesn't get their own join event.
    this.broadcast({ t: "join", player: p.info });
    p.ws.subscribe(this.topic);
  }

  private handleMine(p: ServerPlayer, nodeId: unknown) {
    if (!p.joined || typeof nodeId !== "number") return;
    let node = this.nodes.get(nodeId);
    if (!node) {
      const spawn = this.world.deposit(nodeId);
      if (!spawn) return;
      const cap = RESOURCE_NODES[spawn.type].capacity;
      node = { spawn, amount: cap, sentAmount: cap };
      this.nodes.set(nodeId, node);
    }
    const t = this.now();
    const cooldownOk = t - p.lastMineAt >= MINING.SWING_INTERVAL * 1000 * 0.8;
    const def = RESOURCE_NODES[node.spawn.type];
    // Distance from the eye to the closest point of the deposit crust (+ slack for latency).
    const eyeY = p.state.y + PLAYER.HEIGHT - PLAYER.EYE_OFFSET;
    const horiz = Math.max(0, Math.hypot(p.state.x - node.spawn.x, p.state.z - node.spawn.z) - depositRadius(node.spawn));
    const dist = Math.hypot(horiz, eyeY - (node.spawn.y + 0.3));
    const reachOk = dist <= MINING.REACH + 1.5;
    const ok = cooldownOk && reachOk && node.amount >= 1;
    if (cooldownOk) p.lastMineAt = t;

    // Everyone sees the strike (particles/sfx), even if it yields nothing.
    this.broadcast({ t: "hit", player: p.info.id, node: nodeId, ok });
    if (!ok) return;

    node.amount -= MINING.YIELD_PER_HIT;
    node.sentAmount = Math.floor(node.amount);
    this.broadcast({ t: "node", id: nodeId, amount: node.sentAmount });
    this.give(p, def.item, MINING.YIELD_PER_HIT);
  }

  private handlePickup(p: ServerPlayer, id: unknown) {
    if (!p.joined || typeof id !== "number") return;
    const b = this.world.branch(id);
    if (!b || this.takenBranches.has(id)) return;
    const dist = Math.hypot(p.state.x - b.x, p.state.z - b.z);
    if (dist > PICKUP.REACH + 1.5 || Math.abs(p.state.y - b.y) > 3) return;
    this.takenBranches.set(id, this.now() + PICKUP.BRANCH_RESPAWN * 1000);
    this.broadcast({ t: "taken", id, by: p.info.id });
    this.give(p, "branches", PICKUP.BRANCH_YIELD);
  }

  private give(p: ServerPlayer, item: ItemId, count: number) {
    p.inventory[item] = Math.min(INVENTORY_CAP, (p.inventory[item] ?? 0) + count);
    this.send(p, { t: "inv", inventory: p.inventory });
  }

  private tick(dt: number) {
    // Resource regeneration.
    for (const n of this.nodes.values()) {
      const def = RESOURCE_NODES[n.spawn.type];
      n.amount = Math.min(def.capacity, n.amount + def.regenPerSec * dt);
      const whole = Math.floor(n.amount);
      if (whole !== n.sentAmount) {
        n.sentAmount = whole;
        this.broadcast({ t: "node", id: n.spawn.id, amount: whole });
      }
      if (n.amount >= def.capacity) this.nodes.delete(n.spawn.id); // back to pristine: forget it
    }

    // Branch regrowth.
    if (this.takenBranches.size) {
      const now = this.now();
      const back: number[] = [];
      for (const [id, at] of this.takenBranches) if (now >= at) back.push(id);
      if (back.length) {
        for (const id of back) this.takenBranches.delete(id);
        this.broadcast({ t: "respawn", ids: back });
      }
    }

    // Movement snapshot.
    const entries: SnapshotEntry[] = [];
    for (const p of this.players.values()) if (p.joined) entries.push({ id: p.info.id, ...p.state });
    if (entries.length > 1) this.pub.publish(this.topic, encodeSnapshot(this.now(), entries));
  }

  private allocId(): number {
    // u16 ids, skip ones in use.
    for (;;) {
      const id = this.nextId;
      this.nextId = (this.nextId % 65535) + 1;
      if (!this.players.has(id)) return id;
    }
  }

  private send(p: ServerPlayer, msg: ServerMsg) {
    p.ws.send(JSON.stringify(msg));
  }

  private broadcast(msg: ServerMsg) {
    this.pub.publish(this.topic, JSON.stringify(msg));
  }
}
