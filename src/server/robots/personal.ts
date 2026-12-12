import { type ItemId, isItemId } from "../../shared/data/items";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { coveringTower, type Requests, ROBOTS, sanitizeRequests } from "../../shared/robots/robots";
import { isEphemeral } from "../access/OperatorRegistry";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { Fleet } from "./Fleet";
import { addInto, putInto, zoneStorages } from "./supply";

/** Seconds between checks of what each player is short of. */
const EVERY = 1.5;

/**
 * Personal logistics: each operator keeps a short list of "always carry this many" (saved by operator key). While
 * they stand in the zone of a working roboport whose storages hold what they lack, a bot takes up to ROBOTS.CARGO
 * units out of those storages and flies them over; what does not fit when it lands (or whose owner has left) goes
 * back to the storages, or to the tower's own buffer. Nothing is made or lost on the way.
 */
export class PersonalLogistics {
  readonly requests = new Map<string, Requests>();
  private readonly told = new Map<number, string>();
  private readonly waiting = new Set<string>();
  /** Who is in the room right now (a bot that lands after its player left takes its cargo back). */
  private present = new Set<ServerPlayer>();
  private wait = 0;

  constructor(
    private readonly sim: () => MachineSim,
    private readonly d: BuildDeps,
    private readonly fleet: Fleet,
  ) {}

  set(p: ServerPlayer, raw: unknown) {
    const list = sanitizeRequests(raw, isItemId);
    if (list.length) this.requests.set(p.ownerKey, list);
    else this.requests.delete(p.ownerKey);
    this.told.delete(p.info.id);
  }

  tick(players: Iterable<ServerPlayer>, dt: number) {
    this.present = new Set(players);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = EVERY;
    for (const p of this.present) {
      if (!p.joined) continue;
      if (this.told.get(p.info.id) !== p.ownerKey) {
        // Their list, once: after they join, and whenever they change it.
        this.told.set(p.info.id, p.ownerKey);
        this.d.send(p, { t: "robot_requests", list: this.requests.get(p.ownerKey) ?? [] });
      }
      if (!this.waiting.has(p.ownerKey)) this.serve(p);
    }
  }

  /** What to save: every operator's list (never a guest's). */
  save(): Record<string, Requests> {
    return Object.fromEntries([...this.requests].filter(([key]) => !isEphemeral(key)));
  }

  load(saved: unknown) {
    if (!saved || typeof saved !== "object") return;
    for (const [key, raw] of Object.entries(saved)) {
      const list = sanitizeRequests(raw, isItemId);
      if (list.length) this.requests.set(key, list);
    }
  }

  /** Send one bot with what `p` lacks, if a tower covers them, has a free bot and its storages hold any of it. */
  private serve(p: ServerPlayer) {
    const lacks = (this.requests.get(p.ownerKey) ?? [])
      .map(([item, n]): [ItemId, number] => [item, n - (p.inventory[item] ?? 0)])
      .filter(([, n]) => n > 0);
    if (!lacks.length) return;
    const sim = this.sim();
    const tower = coveringTower(sim.all.values(), p.state.x, p.state.z);
    const bot = tower ? this.fleet.idle(tower) : -1;
    if (!tower || bot < 0) return;
    const storages = zoneStorages(sim.all, tower);
    const cargo: Inventory = {};
    let room: number = ROBOTS.CARGO;
    for (const [item, want] of lacks) {
      for (const s of storages) {
        const n = Math.min(want - (cargo[item] ?? 0), room, s.items[item] ?? 0);
        if (n <= 0) continue;
        s.items[item] = (s.items[item] ?? 0) - n;
        if (!s.items[item]) delete s.items[item];
        cargo[item] = (cargo[item] ?? 0) + n;
        room -= n;
        sim.touch(s.id);
      }
    }
    if (room === ROBOTS.CARGO) return;
    this.waiting.add(p.ownerKey);
    const land = () => this.hand(p, tower, storages, cargo);
    this.fleet.send(tower, bot, { x: p.state.x, y: p.state.y + 2.2, z: p.state.z }, 0.5, { land, cargo }, p.info.id);
  }

  /** The bot has reached the player: they take what fits; the rest goes back. */
  private hand(p: ServerPlayer, tower: MachineState, storages: MachineState[], cargo: Inventory) {
    this.waiting.delete(p.ownerKey);
    const back: Inventory = {};
    for (const [item, n] of Object.entries(cargo) as [ItemId, number][]) {
      const got = this.present.has(p) ? this.d.give(p, item, n) : 0;
      if (got < n) back[item] = n - got;
    }
    const sim = this.sim();
    const alive = (m: MachineState) => sim.all.get(m.id) === m;
    const left = putInto(storages.filter(alive), back, (id) => sim.touch(id));
    if (!Object.keys(left).length) return;
    addInto(tower.items, left);
    sim.touch(tower.id);
  }
}
