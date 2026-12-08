import type { CableState, Inventory, MachineState } from "../../shared/net/protocol";
import type { MachineSim } from "../machines/MachineSim";
import type { BranchLedger } from "../state/BranchLedger";
import type { DepositLedger } from "../state/DepositLedger";
import type { Inventories } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";
import type { TreeLedger } from "../state/TreeLedger";

export const SAVE_VERSION = 1;

/** Everything a room has changed in its world, as saved. Times are relative (ms left). */
export interface RoomSave {
  v: typeof SAVE_VERSION;
  /** [deposit id, amount] for deposits not full. */
  deposits: Array<[number, number]>;
  /** [branch pile id, ms until it grows back]. */
  branches: Array<[number, number]>;
  felled: number[];
  machines: MachineState[];
  cables: CableState[];
  next: { machine: number; cable: number };
  /** Inventories by player name. */
  players: Record<string, Inventory>;
}

/** The parts of a room that hold saved state. */
export interface RoomParts {
  deposits: DepositLedger;
  branches: BranchLedger;
  trees: TreeLedger;
  machines: MachineSim;
  inventories: Inventories;
}

export function collectRoom(r: RoomParts, online: Iterable<ServerPlayer>, now: number): RoomSave {
  return {
    v: SAVE_VERSION,
    deposits: r.deposits.save(),
    branches: r.branches.save(now),
    felled: [...r.trees.felled],
    ...r.machines.save(),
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
    felled: [...r.trees.felled],
  };
}

export function restoreRoom(r: RoomParts, s: RoomSave, now: number) {
  r.deposits.load(s.deposits);
  r.branches.load(s.branches, now);
  for (const id of s.felled) r.trees.felled.add(id);
  r.machines.load(s);
  for (const [name, inv] of Object.entries(s.players)) r.inventories.parked.set(name, { ...inv });
}
