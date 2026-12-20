import { NET } from "../shared/data/constants";
import { isLocale, withLocale } from "../shared/i18n/locale";
import { type ClientMsg, encodeSnapshot, type ServerMsg } from "../shared/net/protocol";
import { roomSeed } from "../shared/util/math";
import { BIOME_NAMES, WorldGen } from "../shared/world/worldgen";
import { isEphemeral } from "./access/OperatorRegistry";
import { RoomGate } from "./access/RoomGate";
import { BlueprintSystem } from "./blueprints/BlueprintSystem";
import { nexusSink, roomCampaign } from "./campaign/roomCampaign";
import { ChatSystem } from "./chat/ChatSystem";
import { Pins } from "./control/Pins";
import { Frontier, type Handler } from "./frontier/Frontier";
import { BuildSystem } from "./machines/BuildSystem";
import { roomBuildDeps } from "./machines/buildDeps";
import { Orbit } from "./orbit/Orbit";
import { OverclockSystem } from "./overclock/OverclockSystem";
import { collectRoom, type RoomParts, type RoomSaves, restoreRoom } from "./persist/roomSave";
import { welcome } from "./persist/welcome";
import { Outbox } from "./presence/Outbox";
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
export class Room {
  readonly orbit: Orbit;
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
  private readonly campaign: ReturnType<typeof roomCampaign>;
  private readonly overclock: OverclockSystem;
  private readonly chat: ChatSystem;
  private readonly day = new DayClock();
  readonly gate: RoomGate; // who may find and enter the room
  private saveIn = AUTOSAVE;
  private readonly ids = new PlayerIds();
  private readonly out: Outbox;
  private readonly startedAt = performance.now();
  private readonly timer: ReturnType<typeof setInterval>;
  constructor(
    readonly name: string,
    pub: Publisher,
    private readonly store: RoomSaves | null,
    opts: RoomOptions,
  ) {
    this.gate = new RoomGate(opts.keys);
    this.out = new Outbox(pub, `room:${name}`);
    this.seed = roomSeed(name);
    this.world = new WorldGen(this.seed);
    this.deposits = new DepositLedger(this.world);
    this.branches = new BranchLedger(this.world);
    const deps = roomBuildDeps(this.inventories, {
      ...{ world: this.world, send: this.send, broadcast: (m) => this.broadcast(m) },
      ...{ now: () => this.now(), sun: () => this.day.sun(), announce: (w) => this.out.announce(w) },
      day: () => this.day.time,
    });
    this.tech = new TechSystem(deps, opts.sandbox);
    this.campaign = roomCampaign(deps, this.tech, () => this.build, this.players);
    deps.research = nexusSink(this.tech, this.campaign, () => this.build.machines.industry);
    this.build = new BuildSystem(deps);
    this.orbit = new Orbit(this.seed, this.build, deps, this.players, (d) => this.campaign.record(d));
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
  readonly now = () => performance.now() - this.startedAt;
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
    this.out.deafen(ws);
    if (!p.joined) return;
    this.campaign.crew.leave(p.info.id);
    this.orbit.leave(p);
    this.rovers.leave(p);
    if (!isEphemeral(p.ownerKey)) for (const kept of [this.inventories, this.gear, this.spawns]) kept.park(p);
    this.hazards.forget(p.info.id);
    this.build.leave(p);
    this.broadcast({ t: "leave", id: p.info.id });
  }
  onBinary(ws: GameSocket, data: Uint8Array) {
    const p = this.players.get(ws.data.playerId);
    if (p?.joined && !this.orbit.away(p) && !this.rovers.driving(p)) moveTo(p, data, (x, z) => this.world.height(x, z));
  }
  onText(ws: GameSocket, raw: string) {
    const p = this.players.get(ws.data.playerId);
    const msg = p ? parseClientMsg(raw) : null;
    if (!p || !msg) return;
    if ((msg.t === "hello" || msg.t === "lang") && isLocale(msg.lang)) this.out.speak(p, msg.lang);
    if (msg.t !== "lang") withLocale(p.locale, () => this.route(p, msg)); // answered in the player's language
  }
  private route(p: ServerPlayer, msg: ClientMsg) {
    if (msg.t === "hello") return p.joined ? undefined : this.hello(p, msg);
    if (msg.t === "ping") return this.send(p, { t: "pong", id: msg.id, time: this.now() });
    if (!p.joined) return;
    if (msg.t === "industry")
      return void this.build.machines.industry.command(msg, this.campaign.state, !!this.tech.state.sandbox);
    if (msg.t === "orbit" || msg.t === "horizon") return this.rovers.driving(p) ? undefined : this.orbit.handle(p, msg);
    if (this.orbit.away(p) && !this.chat.handles(msg)) return;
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
    clearInterval(this.timer);
  }
  private hello(p: ServerPlayer, msg: Extract<ClientMsg, { t: "hello" }>) {
    const lobby = { players: this.players.values(), remove: (ws: GameSocket) => this.remove(ws), send: this.send };
    const spawn = this.gate.letIn(p, msg, this.parts(), lobby);
    if (spawn === false) return;
    p.joined = true;
    const history = this.chat.history();
    this.send(p, welcome(p, this.parts(), this.players.values(), this.name, this.seed, this.now(), spawn, history));
    this.campaign.greet(p);
    this.broadcast({ t: "join", player: p.info });
    this.out.listen(p); // after the join event: the joining player doesn't get their own
  }
  private parts(): RoomParts {
    const { deposits, branches, inventories, gear, spawns, tech, campaign, day, overclock: cores, gate } = this;
    return {
      ...{ deposits, branches, inventories, gear, spawns, tech, campaign, day, cores, gate },
      ...{ orbit: this.orbit, horizon: this.orbit.deep, pins: this.pins, frontier: this.frontier },
      ...{ rovers: this.rovers, blueprints: this.blueprints, ...this.build.parts() },
    };
  }
  private tick(dt: number) {
    this.deposits.tick(dt, (id, amount) => this.broadcast({ t: "node", id, amount }));
    const back = this.branches.regrow(this.now());
    if (back.length) this.broadcast({ t: "respawn", ids: back });
    this.orbit.tick(dt);
    const ground = [...this.players.values()].filter((p) => !this.orbit.away(p));
    this.gather.tick(ground, dt);
    this.build.tick(dt);
    this.frontier.tick(dt, ground);
    this.rovers.tick();
    this.hazards.tick(ground, dt);
    this.tech.tick(dt);
    this.campaign.tick(dt);
    this.day.tick(dt, (m) => this.broadcast(m));
    this.saveIn -= dt;
    if (this.saveIn <= 0) this.save();
    if (this.players.size > 1) this.out.publish(encodeSnapshot(this.now(), snapshotEntries(ground)));
  }
  private readonly send = (p: ServerPlayer, msg: ServerMsg) => {
    if (msg.t === "revive") this.rovers.leave(p, true);
    p.ws.send(JSON.stringify(msg));
  };
  private broadcast(msg: ServerMsg) {
    this.out.broadcast(msg);
    this.chat.observe(msg);
  }
}
