import type { CampaignState } from "../../shared/campaign/phases";
import type { TechState } from "../../shared/data/tech";
import type { DroneState } from "../../shared/drones/flight";
import type { BeltState, CableState, GearState, Inventory, PipeState } from "../../shared/net/protocol";
import type { RailState } from "../../shared/trains/rails";
import type { RoomGate } from "../access/RoomGate";
import type { RoomAccess } from "../access/roomAccess";
import type { BeltSim } from "../belts/BeltSim";
import type { CampaignSystem } from "../campaign/CampaignSystem";
import type { SavedMachine } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { OverclockSystem } from "../overclock/OverclockSystem";
import type { PipeSim } from "../pipes/PipeSim";
import type { BranchLedger } from "../state/BranchLedger";
import type { DepositLedger } from "../state/DepositLedger";
import type { Inventories } from "../state/Inventories";
import type { PlayerSpawns, SavedSpawn } from "../state/PlayerSpawns";
import type { ServerPlayer } from "../state/players";
import type { TreeLedger } from "../state/TreeLedger";
import type { SavedStructure, StructureSystem } from "../structures/StructureSystem";
import type { GearSystem } from "../survival/GearSystem";
import type { TechSystem } from "../tech/TechSystem";
import type { Railway } from "../trains/Railway";
import type { DayClock } from "../world/DayClock";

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
 * with players' things keyed by operator key instead of name. v21 adds hall modules to the same structure tuples. Older saves still load (missing fields start empty: no belts, pipes, gear or pieces, no research done; plain belts, splitter outputs open to any
 * item, lifts going up; the morning, nothing on the back, empty batteries; no drones flying; nothing paused, empty
 * hands; no track, no trains; pipes and tanks work out their fluid on the first tick; every belt and pipe a curve; the campaign
 * at phase 1, its objectives checked against the room on the first tick; every core still in the world, no machine
 * overclocked; supports on the ground or a foundation, every lift one floor high; every player back by the origin; public, no password, things by name until their operator claims them).
 */
export const SAVE_VERSION = 21;
/** Every version this server reads: 1 to SAVE_VERSION. */
export const LOADABLE_VERSIONS: readonly number[] = Array.from({ length: SAVE_VERSION }, (_, i) => i + 1);

/** Everything a room has changed in its world, as saved. Times are relative (ms left). */
export interface RoomSave {
  v: number;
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
  /** Stratic Cores collected (missing before v16). */
  cores?: number[];
  /** Where each player stood when they left, by operator key (by name before v20; missing before v19). */
  spawns?: Record<string, SavedSpawn>;
  /** Who may find and enter the room (missing before v20: public, open). */
  access?: RoomAccess;
  /** Operator key → the name they last joined with (missing before v20). */
  operators?: Record<string, string>;
}

/** The parts of a room that hold saved state. */
export interface RoomParts {
  deposits: DepositLedger;
  branches: BranchLedger;
  trees: TreeLedger;
  machines: MachineSim;
  belts: BeltSim;
  pipes: PipeSim;
  inventories: Inventories;
  gear: GearSystem;
  spawns: PlayerSpawns;
  tech: TechSystem;
  campaign: Pick<CampaignSystem, "save" | "load">;
  cores: Pick<OverclockSystem, "save" | "load">;
  structures: StructureSystem;
  day: DayClock;
  drones: { list(): DroneState[]; load(list: unknown[]): void };
  railway: Pick<Railway, "save" | "load">;
  gate: Pick<RoomGate, "save" | "load">;
}

export function collectRoom(r: RoomParts, online: Iterable<ServerPlayer>, now: number): RoomSave {
  const m = r.machines.save();
  const b = r.belts.save();
  const p = r.pipes.save();
  const s = r.structures.save();
  const rw = r.railway.save();
  return {
    v: SAVE_VERSION,
    deposits: r.deposits.save(),
    branches: r.branches.save(now),
    felled: [...r.trees.felled],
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
    campaign: r.campaign.save(),
    cores: r.cores.save(),
    ...r.gate.save(),
  };
}

/** The room's changes as a joining player needs them (part of the welcome). */
export function roomView(r: RoomParts) {
  return {
    nodes: r.deposits.snapshot(),
    taken: r.branches.ids(),
    machines: [...r.machines.all.values()],
    cables: [...r.machines.cables.values()],
    belts: r.belts.list(),
    pipes: r.pipes.list(),
    felled: [...r.trees.felled],
    tech: r.tech.save(),
    campaign: r.campaign.save(),
    cores: r.cores.save(),
    structures: r.structures.list(),
    day: r.day.time,
    drones: r.drones.list(),
    ...(({ rails, trains }) => ({ rails, trains }))(r.railway.save()),
  };
}

export function restoreRoom(r: RoomParts, s: RoomSave, now: number) {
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
  r.campaign.load(s.campaign);
  r.cores.load(s.cores);
  r.structures.load(s.structures ?? [], s.next.structure ?? 1);
  r.day.load(s.day);
  r.drones.load(Array.isArray(s.drones) ? s.drones : []);
  r.railway.load({ rails: s.rails, trains: s.trains, next: s.next });
}
