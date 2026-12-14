import { type ItemId, isItemId } from "../data/items";
import type { Inventory } from "../net/protocol";
import type { Member, Point } from "../orbit/model";
import { cleanDawn, cleanGrid } from "./clean";
import { freshGrid, type Grid } from "./corona";
import { type Dawn, freshDawn } from "./dawn";
import { type Block, type Convoy, cleanInventory, isBlockKind, type Lane, type Umbra } from "./deep";

/** A probe on station around the singularity: its slot (catalog.ts) and what is left of it, 1..0 (0: lost). */
export interface Probe {
  slot: number;
  health: number;
  /** Fraction of the next unit of data. */
  data: number;
}
/** Figures kept since G8.1 for the final summary (rooms older than a field simply start it at zero). */
const LEDGER = { data: 0, probesLost: 0, trips: 0, freight: 0, rescues: 0, deliveredMJ: 0, peakKW: 0 };
export type Ledger = typeof LEDGER;
export interface HState {
  /** Project clock (s): what the simulation in sim.ts reads. */
  clock: number;
  /** Observatory dials 0..1, held alignment 0..1, automatic tracking bought / on. */
  az: number;
  el: number;
  lens: number;
  servo: boolean;
  auto: boolean;
  /** Probe network coverage 0..1, correct correlations so far, puzzle offset, picks blocked until (clock). */
  net: number;
  corr: number;
  salt: number;
  hold: number;
  probes: Probe[];
  /** The working orbit is known: the way in is open. */
  route: boolean;
  /** Shipyard stages built (0..3), the ship once assembled, and the deep base (deep.ts). */
  yard: number;
  umbra?: Umbra;
  base: Block[];
  store: Inventory;
  lanes: Lane[];
  convoy?: Convoy;
  /** Which lane the next convoy looks at first, shipments landed at the base, and when each site rests until. */
  turn: number;
  supplied: number;
  sites: number[];
  /** The crown and its power (corona.ts), and its commissioning (dawn.ts). */
  grid: Grid;
  dawn: Dawn;
  ledger: Ledger;
}
export const initial = (): HState => ({
  ...{ clock: 0, az: 0.5, el: 0.5, lens: 0, servo: false, auto: false, net: 0, corr: 0, salt: 0, hold: 0 },
  ...{ probes: [], route: false, yard: 0, base: [], store: {}, lanes: [], turn: 0, supplied: 0, sites: [0, 0, 0] },
  ...{ grid: freshGrid(), dawn: freshDawn(), ledger: { ...LEDGER } },
});
export type HorizonCommand = {
  t: "horizon";
  op:
    | ("lens" | "auto" | "probe" | "recover" | "correlate")
    | ("yard" | "umbra" | "board" | "leave" | "load" | "tank" | "depart" | "recall" | "evac")
    | ("move" | "boots" | "rescue" | "block" | "unblock" | "scan" | "lane")
    | ("part" | "queue" | "strip" | "start" | "stop" | "cool" | "repair" | "charge" | "rx" | "rxset" | "arm");
  /** Slot, delay, amount or player. */
  index?: number;
  /** Dial steps for "lens"; grid cell for "block". */
  x?: number;
  y?: number;
  item?: ItemId;
  kind?: string;
  point?: Point;
  /** "load": out of the hold; "lane": base → station. */
  down?: boolean;
};
export type HorizonSignal = { t: "singularity"; state: HState } | { t: "voyagers"; crew: Member[] };
const num = (v: unknown, d: number, lo = 0, hi = Number.MAX_SAFE_INTEGER) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
function ship(raw: Partial<Umbra> | undefined): Umbra | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const total = num(raw.total, 0, 0, 600);
  return {
    ...{ at: raw.at === "deep" ? "deep" : "yard", left: num(raw.left, 0, 0, total), total },
    ...{ fuel: Math.floor(num(raw.fuel, 0, 0, 12)), coolant: Math.floor(num(raw.coolant, 0, 0, 12)) },
    hold: cleanInventory(raw.hold, 400),
    ...(raw.tow === true ? { tow: true } : {}),
  };
}
/** A save made safe: unknown shapes become a fresh project, missing fields their defaults. */
export function sanitize(raw: unknown): HState {
  const s = initial();
  if (!raw || typeof raw !== "object") return s;
  const r = raw as Partial<HState>;
  s.clock = num(r.clock, 0);
  s.az = num(r.az, 0.5, 0, 1);
  s.el = num(r.el, 0.5, 0, 1);
  s.lens = num(r.lens, 0, 0, 1);
  s.net = num(r.net, 0, 0, 1);
  s.corr = Math.floor(num(r.corr, 0, 0, 99));
  s.salt = Math.floor(num(r.salt, 0));
  s.hold = num(r.hold, 0);
  s.servo = r.servo === true;
  s.auto = s.servo && r.auto === true;
  s.route = r.route === true;
  if (Array.isArray(r.probes))
    for (const p of r.probes as Partial<Probe>[]) {
      const slot = Number.isInteger(p?.slot) ? (p?.slot as number) : -1;
      if (slot >= 0 && slot < 6 && !s.probes.some((q) => q.slot === slot))
        s.probes.push({ slot, health: num(p.health, 1, 0, 1), data: num(p.data, 0, 0, 1) });
    }
  s.yard = Math.floor(num(r.yard, 0, 0, 3));
  s.umbra = s.yard >= 3 ? ship(r.umbra) : undefined;
  if (Array.isArray(r.base))
    for (const b of r.base as Partial<Block>[]) {
      const [x, z] = [b?.x, b?.z];
      if (!isBlockKind(b?.kind) || !Number.isInteger(x) || !Number.isInteger(z)) continue;
      if (s.base.length < 200 && !s.base.some((q) => q.x === x && q.z === z))
        s.base.push({ kind: b.kind, x: x as number, z: z as number, cycle: num(b.cycle, 0, 0, 1) });
    }
  s.store = cleanInventory(r.store);
  if (Array.isArray(r.lanes))
    for (const l of (r.lanes as Partial<Lane>[]).slice(0, 8))
      if (isItemId(l?.item)) s.lanes.push({ item: l.item, out: l.out !== false, priority: num(l.priority, 1, 1, 2) });
  const c = r.convoy;
  if (c && isItemId(c.item) && num(c.qty, 0) > 0)
    s.convoy = {
      ...{ item: c.item, out: c.out !== false, priority: 1, qty: Math.floor(num(c.qty, 0, 0, 80)) },
      ...{ left: num(c.left, 0, 0, 45), ...(c.back === true ? { back: true } : {}) },
    };
  s.turn = Math.floor(num(r.turn, 0));
  s.supplied = Math.floor(num(r.supplied, 0));
  if (Array.isArray(r.sites)) s.sites = [0, 1, 2].map((i) => num(r.sites?.[i], 0));
  s.grid = cleanGrid(r.grid);
  s.dawn = cleanDawn(r.dawn);
  if (r.ledger && typeof r.ledger === "object")
    for (const k of Object.keys(s.ledger) as (keyof Ledger)[]) s.ledger[k] = num((r.ledger as Ledger)[k], 0);
  return s;
}
