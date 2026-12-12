import { NET } from "../shared/data/constants";
import { type ClientMsg, encodeSnapshot, type ServerMsg } from "../shared/net/protocol";
import { roomSeed } from "../shared/util/math";
import { BIOME_NAMES, WorldGen } from "../shared/world/worldgen";
import { isEphemeral } from "./access/OperatorRegistry";
import { RoomGate } from "./access/RoomGate";
import { BlueprintSystem } from "./blueprints/BlueprintSystem";
import type { CampaignSystem } from "./campaign/CampaignSystem";
import { nexusSink, roomCampaign } from "./campaign/roomCampaign";
import { ChatSystem } from "./chat/ChatSystem";
import { Pins } from "./control/Pins";
import { Frontier, type Handler } from "./frontier/Frontier";
import { BuildSystem } from "./machines/BuildSystem";
import { roomBuildDeps } from "./machines/buildDeps";
import { OverclockSystem } from "./overclock/OverclockSystem";
import type { RoomStore } from "./persist/RoomStore";
import { collectRoom, type RoomParts, restoreRoom, roomView } from "./persist/roomSave";
import { BranchLedger } from "./state/BranchLedger";
import { DepositLedger } from "./state/DepositLedger";
import { GatherSystem } from "./state/GatherSystem";
import { Inventories } from "./state/Inventories";
import { PlayerSpawns } from "./state/PlayerSpawns";
import { newPlayer, PlayerIds, type ServerPlayer, snapshotEntries } from "./state/players";
import { GearSystem } from "./survival/GearSystem";
import { HazardSystem } from "./survival/HazardSystem";
import { TechSystem } from "./tech/TechSystem";
import { type GameSocket, moveTo, type Publisher, parseClientMsg, type RoomOptions } from "./types";
import { RoverSystem } from "./vehicles/RoverSystem";
import { DayClock } from "./world/DayClock";

const AUTOSAVE = 15; // seconds between autosaves while players are in the room

/** One co-op session over an infinite procedural world: only its *changes* are stored, loaded on open, saved often. */
export class Room {
  readonly topic: string;
  readonly seed: number;
  private readonly world: WorldGen;
  private readonly players = new Map<number, ServerPlayer>();
  private readonly deposits: DepositLedger;
  private readonly branches: BranchLedger;
  private readonly build: BuildSystem;
  private readonly pins = new Pins((m) => this.broadcast(m));
  private readonly frontier: Frontier;
  private readonly rovers: RoverSystem;
  private readonly blueprints: BlueprintSystem;
  private readonly gather: GatherSystem;
  private readonly inventories = new Inventories();
  private readonly gear: GearSystem;
  private readonly spawns = new PlayerSpawns();
  private readonly hazards: HazardSystem;
  private readonly tech: TechSystem;
  private readonly campaign: CampaignSystem;
  private readonly overclock: OverclockSystem;
  private readonly chat: ChatSystem;
  private readonly day = new DayClock();
  readonly gate = new RoomGate(); // who may find and enter the room
  private saveIn = AUTOSAVE;
  private readonly ids = new PlayerIds();
  private readonly startedAt = performance.now();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    readonly name: string,
    private readonly pub: Publisher,
    private readonly store: RoomStore | null = null,
    opts: RoomOptions = {},
  ) {
    this.topic = `room:${name}`;
    this.seed = roomSeed(name);
    this.world = new WorldGen(this.seed);
    this.deposits = new DepositLedger(this.world);
    this.branches = new BranchLedger(this.world);
    const deps = roomBuildDeps(this.inventories, {
      ...{ world: this.world, send: this.send, broadcast: (m) => this.broadcast(m) },
      ...{ now: () => this.now(), sun: () => this.day.sun() },
    });
    this.tech = new TechSystem(deps, opts.sandbox);
    this.campaign = roomCampaign(deps, this.tech, () => this.build, this.players);
    deps.research = nexusSink(this.tech, this.campaign);
    this.build = new BuildSystem(deps);
    this.rovers = new RoverSystem(this.build, deps);
    this.blueprints = new BlueprintSystem(this.build, deps);
    this.frontier = new Frontier(this.build, deps, () => this.tech.state.sandbox);
    this.gather = new GatherSystem(this.deposits, this.branches, deps, this.tech);
    this.gear = new GearSystem(this.inventories, deps.send);
    this.overclock = new OverclockSystem(deps, () => this.build.machines);
    this.chat = new ChatSystem({ ...deps, biome: (x, z) => BIOME_NAMES[this.world.biome.at(x, z)] });
    this.hazards = new HazardSystem(this.world, deps.send, () => this.build.machines.all.values());
    const saved = store?.load(name);
    if (saved) restoreRoom(this.parts(), saved, this.now());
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
    const player = newPlayer(ws, id, (x, z) => this.world.height(x, z));
    this.players.set(id, player);
    return true;
  }
  remove(ws: GameSocket) {
    const p = this.players.get(ws.data.playerId);
    if (p?.ws !== ws) return; // gone already (replaced by a newer socket of theirs)
    this.players.delete(ws.data.playerId);
    ws.unsubscribe(this.topic);
    if (!p.joined) return;
    this.rovers.leave(p);
    if (!isEphemeral(p.ownerKey)) for (const kept of [this.inventories, this.gear, this.spawns]) kept.park(p);
    this.hazards.forget(p.info.id);
    this.build.leave(p);
    this.broadcast({ t: "leave", id: p.info.id });
  }
  onBinary(ws: GameSocket, data: Uint8Array) {
    const p = this.players.get(ws.data.playerId);
    if (p?.joined && !this.rovers.driving(p)) moveTo(p, data, (x, z) => this.world.height(x, z));
  }
  onText(ws: GameSocket, raw: string) {
    const p = this.players.get(ws.data.playerId);
    const msg = p ? parseClientMsg(raw) : null;
    if (!p || !msg) return;
    if (msg.t === "hello") return this.hello(p, msg);
    if (msg.t === "ping") return this.send(p, { t: "pong", id: msg.id, time: this.now() });
    if (!p.joined) return;
    const { rovers, blueprints, build, gather, gear, tech, campaign, overclock, chat, pins, frontier } = this;
    const all: Handler[] = [pins, rovers, blueprints, build, gather, gear, tech, campaign, overclock, chat, frontier];
    for (const s of all) if (s.handles(msg)) return s.handle(p, msg as never);
  }
  save() {
    this.saveIn = AUTOSAVE;
    const online = [...this.players.values()].filter((p) => p.joined && !isEphemeral(p.ownerKey));
    this.store?.save(this.name, collectRoom(this.parts(), online, this.now()));
  }
  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  /** Let a player in (right password, a name that is free or theirs) and hand back what they carried, wore, where. */
  private hello(p: ServerPlayer, msg: Extract<ClientMsg, { t: "hello" }>) {
    if (p.joined) return;
    const lobby = { players: this.players.values(), remove: (ws: GameSocket) => this.remove(ws), send: this.send };
    const spawn = this.gate.letIn(p, msg, this.parts(), lobby);
    if (spawn === false) return;
    p.joined = true;
    this.send(p, {
      t: "welcome",
      ...{ id: p.info.id, room: this.name, seed: this.seed, time: this.now() },
      players: [...this.players.values()].filter((o) => o.joined && o !== p).map((o) => o.info),
      ...{ inventory: p.inventory, gear: { ...p.gear }, spawn, access: this.gate.view() },
      ...roomView(this.parts()),
      chat: this.chat.history(),
    });
    this.campaign.greet(p);
    this.broadcast({ t: "join", player: p.info });
    p.ws.subscribe(this.topic); // after the join event: the joining player doesn't get their own
  }
  private parts(): RoomParts {
    const { deposits, branches, inventories, gear, spawns, tech, campaign, day, overclock: cores, gate } = this;
    return {
      ...{ deposits, branches, inventories, gear, spawns, tech, campaign, day, cores, gate },
      ...{ pins: this.pins, frontier: this.frontier },
      rovers: this.rovers,
      blueprints: this.blueprints,
      ...this.build.parts(),
    };
  }
  private tick(dt: number) {
    this.deposits.tick(dt, (id, amount) => this.broadcast({ t: "node", id, amount }));
    const back = this.branches.regrow(this.now());
    if (back.length) this.broadcast({ t: "respawn", ids: back });
    this.gather.tick(this.players.values(), dt);
    this.build.tick(dt);
    this.frontier.tick(dt, this.players.values());
    this.rovers.tick();
    this.hazards.tick(this.players.values(), dt);
    this.tech.tick(dt);
    this.campaign.tick(dt);
    this.day.tick(dt, (m) => this.broadcast(m));
    this.saveIn -= dt;
    if (this.saveIn <= 0) this.save();
    const entries = snapshotEntries(this.players.values());
    if (entries.length > 1) this.pub.publish(this.topic, encodeSnapshot(this.now(), entries));
  }
  private readonly send = (p: ServerPlayer, msg: ServerMsg) => {
    if (msg.t === "revive") this.rovers.leave(p, true);
    p.ws.send(JSON.stringify(msg));
  };
  private broadcast(msg: ServerMsg) {
    this.pub.publish(this.topic, JSON.stringify(msg));
    this.chat.observe(msg);
  }
}
