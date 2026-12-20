import type { Blueprint } from "../../shared/blueprints/blueprint";
import { type CampaignState, sanitizeCampaign } from "../../shared/campaign/phases";
import type { TechState } from "../../shared/data/tech";
import type { BeltState, CableState, GearState, Inventory, PipeState } from "../../shared/net/protocol";
import type { RailState } from "../../shared/trains/rails";
import type { RoomAccess } from "../access/roomAccess";
import type { FrontierSave } from "../frontier/Frontier";
import type { SavedMachine } from "../machines/consumers";
import type { SavedSpawn } from "../state/PlayerSpawns";
import type { ServerPlayer } from "../state/players";
import type { SavedStructure } from "../structures/StructureSystem";
import type { RoomParts } from "./roomParts";

export type { RoomParts } from "./roomParts";
/**
 * v2 adds smelter and storage fields to machines, v3 conveyor belts (with what
 * rides them), v4 water pipes and the water in pumps and turbines, v5 the gear each
 * player wears, v6 the room's research, v7 foundations, ramps and walls (and the height of machines on them), v8
 * belt tiers (Mk2), smart splitter rules and reversed lifts, v9 the solar clock, the jetpack slot (gear `back`) and
 * what batteries hold (`charge`), v10 drone ports (`droneMode`, `channel`, `hasDrone`) and the drones in the air with
 * their cargo, v11 paused machines (`standby`) and the zipline slot (gear `hands`), v12 the railway (`rails`, train
 * stations' `trainMode` and `trainLine`, `trains` on the track or at stations with their cargo), v13 typed fluids (`fluid` on
 * tanks, refineries and pipes) and the refining machines, uranium and reactors, v14 90° belts and pipes (`style`) and the
 * manufacturer, v15 the co-op campaign (phase, objectives met, cargo, completed), v16 overclocking (Stratic Cores collected:
 * `cores`, and each machine's `overclock`), v17 stacked supports (a raised support's `y`) and lifts of 1 to 4 floors
 * (`floors`), v18 door and window walls, walkways, floodlights and radar towers, v19 where each player stood when they
 * left (`spawns`), v20 the room's access (`access`: private, password hash) and who owns which name (`operators`),
 * with players' things keyed by operator key instead of name. v21 adds hall modules to the same structure tuples, v22
 * shared blueprints, v23 rovers, v24 the autonomous frontier: capsules worked on or open (`capsules`), alternative
 * recipes unlocked (`alts`), robot jobs, personal requests and cargo in the air (`robots`), reactors' waste, logic
 * pieces' settings and roboports' bots (machine fields), v25 the petrochemical industry (`fluids`, valves, tank locks, wells' `rich`, tank wagons, one more industrial project), v26 continental logistics (roads, station upgrades, extended trains and Atlas). Older saves still load (missing fields start empty: no belts, pipes, gear or pieces, no research done; plain belts, splitter outputs open to any
 * item, lifts going up; the morning, nothing on the back, empty batteries; no drones flying; nothing paused, empty
 * hands; no track, no trains; pipes and tanks work out their fluid on the first tick; every belt and pipe a curve; the campaign
 * at phase 1, its objectives checked against the room on the first tick; every core still in the world, no machine
 * overclocked; supports on the ground or a foundation, every lift one floor high; every player back by the origin; public, no password, things by name until their operator claims them).
 */
export const SAVE_VERSION = 26;
/** Every version this server reads: 1 to SAVE_VERSION. */
export const LOADABLE_VERSIONS: readonly number[] = Array.from({ length: SAVE_VERSION }, (_, i) => i + 1);
/** Where a room keeps its save: SQLite on the server (RoomStore), the browser's storage for a local room. */
export interface RoomSaves {
  load(name: string): RoomSave | null;
  save(name: string, save: RoomSave): void;
}
/** Everything a room has changed in its world, as saved. Times are relative (ms left). */
export interface RoomSave extends FrontierSave {
  v: number;
  orbit?: import("../../shared/orbit/model").Save;
  /** Proyecto Horizonte (G8); missing in a room saved before it. */
  horizon?: unknown;
  pins?: import("../../shared/control/pins").Pin[];
  rovers?: import("../../shared/vehicles/rover").SavedRover[];
  blueprints?: Blueprint[]; // v22
  /** [deposit id, amount] for deposits not full. */
  deposits: Array<[number, number]>;
  /** [branch pile id, ms until it grows back]. */
  branches: Array<[number, number]>;
  felled: number[];
  machines: SavedMachine[];
  cables: CableState[];
  /** Missing before v3. */
  belts?: BeltState[];
  /** Missing before v4. */
  pipes?: PipeState[];
  /** Foundations, ramps and walls, compact (missing before v7). */
  structures?: SavedStructure[];
  next: {
    machine: number;
    cable: number;
    belt?: number;
    pipe?: number;
    structure?: number;
    rail?: number;
    train?: number;
  };
  /** Inventories by operator key (by player name before v20). */
  players: Record<string, Inventory>;
  /** Gear worn, by operator key (by name before v20; missing before v5; no `back` before v9). */
  gear?: Record<string, Partial<GearState>>;
  /** Research: unlocked, active, delivered per technology, sandbox flag (missing before v6). */
  tech?: TechState;
  /** The solar clock, 0..1 (missing before v9). */
  day?: number;
  /** Drones in the air, with their cargo (missing before v10; checked one by one on load). */
  drones?: unknown[];
  /** Rails and trains (missing before v12; trains checked one by one on load). */
  rails?: RailState[];
  trains?: unknown[];
  /** The co-op campaign (missing before v15). */
  campaign?: CampaignState;
  industry?: import("../../shared/industry/state").Progress;
  /** Stratic Cores collected (missing before v16). */
  cores?: number[];
  /** Where each player stood when they left, by operator key (by name before v20; missing before v19). */
  spawns?: Record<string, SavedSpawn>;
  /** Who may find and enter the room (missing before v20: public, open). */
  access?: RoomAccess;
  /** Operator key → the name they last joined with (missing before v20). */
  operators?: Record<string, string>;
}
export function collectRoom(r: RoomParts, online: Iterable<ServerPlayer>, now: number): RoomSave {
  const m = r.machines.save();
  const b = r.belts.save();
  const p = r.pipes.save();
  const s = r.structures.save();
  const rw = r.railway.save();
  return {
    v: SAVE_VERSION,
    orbit: r.orbit.save(),
    horizon: r.horizon.save(),
    deposits: r.deposits.save(),
    branches: r.branches.save(now),
    felled: [...r.trees.felled],
    pins: r.pins.list,
    rovers: r.rovers.save(),
    blueprints: r.blueprints.list(),
    machines: m.machines,
    cables: m.cables,
    belts: b.belts,
    pipes: p.pipes,
    structures: s.structures,
    next: { ...m.next, belt: b.next, pipe: p.next, structure: s.next, ...rw.next },
    players: r.inventories.snapshot(online),
    gear: r.gear.snapshot(online),
    spawns: r.spawns.snapshot(online),
    tech: r.tech.save(),
    day: r.day.time,
    drones: r.drones.list(),
    rails: rw.rails,
    trains: rw.trains,
    campaign: { ...r.campaign.save(), industryPending: undefined },
    industry: r.machines.industry.save(),
    cores: r.cores.save(),
    ...r.gate.save(),
    ...r.frontier.save(),
  };
}
/** The room's changes as a joining player needs them (part of the welcome). */
export function roomView(r: RoomParts) {
  return {
    nodes: r.deposits.snapshot(),
    orbit: r.orbit.view(),
    industry: r.machines.industry.report(),
    horizon: r.horizon.view(),
    taken: r.branches.ids(),
    machines: [...r.machines.all.values()],
    cables: [...r.machines.cables.values()],
    belts: r.belts.list(),
    pipes: r.pipes.list(),
    felled: [...r.trees.felled],
    pins: r.pins.list,
    rovers: r.rovers.list(),
    blueprints: r.blueprints.list(),
    tech: r.tech.save(),
    campaign: r.campaign.save(),
    cores: r.cores.save(),
    structures: r.structures.list(),
    day: r.day.time,
    drones: r.drones.list(),
    ...r.frontier.view(),
    ...(({ rails, trains }) => ({ rails, trains }))(r.railway.save()),
  };
}
export function restoreRoom(r: RoomParts, s: RoomSave, now: number) {
  r.orbit.load(s.orbit);
  r.horizon.load(s.horizon);
  r.pins.load(s.pins);
  r.rovers.load(s.v >= 23 ? s.rovers : undefined);
  r.blueprints.load(s.v >= 22 ? s.blueprints : undefined);
  r.deposits.load(s.deposits);
  r.branches.load(s.branches, now);
  for (const id of s.felled) r.trees.felled.add(id);
  r.machines.load(s);
  // Extractors saved before coal carry no ore: they drill whatever their deposit holds now.
  for (const saved of s.machines) {
    const m = r.machines.all.get(saved.id);
    if (m?.type === "extractor" && !saved.ore && saved.node !== null)
      m.ore = r.deposits.ore(saved.node) ?? "ferrite_ore";
  }
  r.belts.load(s.belts ?? [], s.next.belt ?? 1);
  r.pipes.load(s.pipes ?? [], s.next.pipe ?? 1);
  for (const [name, inv] of Object.entries(s.players)) r.inventories.parked.set(name, { ...inv });
  r.gear.restore(s.gear ?? {});
  r.spawns.restore(s.spawns);
  r.gate.load(s);
  r.tech.load(s.tech);
  const campaign = sanitizeCampaign(s.campaign);
  const past = r.tech.state.sandbox ? 0 : campaign.phase - Number(!campaign.completed);
  r.machines.industry.load(s.industry, past, s.v);
  r.campaign.load(s.campaign);
  r.cores.load(s.cores);
  r.structures.load(s.structures ?? [], s.next.structure ?? 1);
  r.day.load(s.day);
  r.drones.load(Array.isArray(s.drones) ? s.drones : []);
  r.railway.load({ rails: s.rails, trains: s.trains, next: s.next });
  if (s.v >= 24) r.frontier.load(s);
}
