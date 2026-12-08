import type { BeltState, CableState, Inventory } from "../../shared/net/protocol";
import type { BeltSim } from "../belts/BeltSim";
import type { SavedMachine } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { BranchLedger } from "../state/BranchLedger";
import type { DepositLedger } from "../state/DepositLedger";
import type { Inventories } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";
import type { TreeLedger } from "../state/TreeLedger";

/**
 * v2 adds smelter and storage fields to machines, v3 conveyor belts (with what
 * rides them); older saves still load (missing fields start empty, no belts).
 */
export const SAVE_VERSION = 3;
export const LOADABLE_VERSIONS: readonly number[] = [1, 2, SAVE_VERSION];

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
  next: { machine: number; cable: number; belt?: number };
  /** Inventories by player name. */
  players: Record<string, Inventory>;
}

/** The parts of a room that hold saved state. */
export interface RoomParts {
  deposits: DepositLedger;
  branches: BranchLedger;
  trees: TreeLedger;
  machines: MachineSim;
  belts: BeltSim;
  inventories: Inventories;
}

export function collectRoom(r: RoomParts, online: Iterable<ServerPlayer>, now: number): RoomSave {
  const m = r.machines.save();
  const b = r.belts.save();
  return {
    v: SAVE_VERSION,
    deposits: r.deposits.save(),
    branches: r.branches.save(now),
    felled: [...r.trees.felled],
    machines: m.machines,
    cables: m.cables,
    belts: b.belts,
    next: { ...m.next, belt: b.next },
    players: r.inventories.snapshot(online),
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
    felled: [...r.trees.felled],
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
  for (const [name, inv] of Object.entries(s.players)) r.inventories.parked.set(name, { ...inv });
}
