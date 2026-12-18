import type { ItemId } from "../data/items";
import type { MachineState } from "../net/protocol";
import { isStore } from "../storage/types";

/** Roboports and their mini-drones. */
export const ROBOTS = {
  /** A tower's bots reach this far from it (m); towers whose zones overlap share their storages. */
  RANGE: 72,
  /** How fast a bot flies (m/s) and how long it works on one piece (s). */
  SPEED: 18,
  WORK_SECONDS: 0.6,
  /** How high over the ground they cruise (m). */
  CRUISE: 7,
  /** Units one bot carries to a player in one trip. */
  CARGO: 40,
  /** Personal logistics: how many requests a player keeps, and the most of one item. */
  REQUEST_MAX: 6,
  REQUEST_CAP: 500,
  /** Jobs waiting or under way in one room. */
  JOB_MAX: 6,
} as const;

/** One piece of a job: a structure, machine, belt, pipe or cable to build, or anything (`x`) to take down. */
export interface JobPiece {
  k: "s" | "m" | "b" | "p" | "c" | "x";
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Structure or machine type (ghosts); for a dismantle, the kind of what goes. */
  type: string;
}

/** A job as every client sees it: its pieces, and which are in place (`done`) or could not be (`failed`). */
export interface RobotJob {
  id: number;
  tower: number;
  by: string;
  name: string;
  mode: "build" | "dismantle";
  pieces: JobPiece[];
  done: number[];
  failed: number[];
}

export type Requests = Array<[ItemId, number]>;

/** A roboport that can work now: powered, not paused, with at least one bot. */
export const towerActive = (m: Pick<MachineState, "type" | "working" | "input">) =>
  m.type === "roboport" && m.working && (m.input.constructor_bot ?? 0) > 0;

export const botsOf = (m: Pick<MachineState, "input">) => m.input.constructor_bot ?? 0;

type Spot = { x: number; z: number };
const near = (a: Spot, b: Spot, r: number) => Math.hypot(a.x - b.x, a.z - b.z) <= r;

/** The active tower nearest (x, z) that covers it, if any. */
export function coveringTower<T extends MachineState>(machines: Iterable<T>, x: number, z: number): T | undefined {
  let best: T | undefined;
  for (const m of machines) {
    if (!towerActive(m) || !near(m, { x, z }, ROBOTS.RANGE)) continue;
    if (!best || Math.hypot(m.x - x, m.z - z) < Math.hypot(best.x - x, best.z - z)) best = m;
  }
  return best;
}

/** `tower` and every roboport chained to it by overlapping zones (active or not: their storages still count). */
export function towerCluster<T extends MachineState>(machines: Iterable<T>, tower: T): T[] {
  const all = [...machines].filter((m) => m.type === "roboport");
  const out = [tower];
  for (let i = 0; i < out.length; i++)
    for (const m of all) if (!out.includes(m) && near(m, out[i] as T, ROBOTS.RANGE * 2)) out.push(m);
  return out;
}

/** The storages inside the zone of any tower of `cluster`, nearest to `tower` first. */
export function storagesOf<T extends MachineState>(machines: Iterable<T>, cluster: T[], tower: Spot): T[] {
  return [...machines]
    .filter((m) => isStore(m.type) && cluster.some((t) => near(t, m, ROBOTS.RANGE)))
    .sort((a, b) => Math.hypot(a.x - tower.x, a.z - tower.z) - Math.hypot(b.x - tower.x, b.z - tower.z));
}

/** Requests from the network or a save: real items, whole amounts, a handful at most. */
export function sanitizeRequests(raw: unknown, isItem: (v: unknown) => v is ItemId): Requests {
  const out = new Map<ItemId, number>();
  for (const row of Array.isArray(raw) ? raw : []) {
    const [item, n] = Array.isArray(row) ? row : [];
    if (!isItem(item) || typeof n !== "number" || !Number.isFinite(n) || n < 1) continue;
    if (out.size < ROBOTS.REQUEST_MAX || out.has(item)) out.set(item, Math.min(ROBOTS.REQUEST_CAP, Math.floor(n)));
  }
  return [...out];
}
