import { isItemId } from "../../shared/data/items";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { TRAIN } from "../../shared/trains/motion";
import type { RailState } from "../../shared/trains/rails";
import type { TrainLeg, TrainState } from "../../shared/trains/trainState";
import { cleanTank } from "./tankers";

const r2 = (v: number) => Math.round(v * 100) / 100;

/** A train as sent and saved: times to the hundredth, its cargo and route copied. */
export const trainView = (t: TrainState): TrainState => ({
  ...t,
  cargo: { ...t.cargo },
  ...(t.tank ? { tank: { fluid: t.tank.fluid, litres: Math.round(t.tank.litres) } } : {}),
  wait: r2(t.wait),
  leg: t.leg && {
    ...t.leg,
    t: r2(t.leg.t),
    route: { ...t.leg.route, steps: t.leg.route.steps.map((s) => ({ ...s })) },
  },
});

/** Only real items in whole positive amounts, at most a full wagon. */
function cleanCargo(raw: unknown, cars: number): Inventory {
  const out: Inventory = {};
  let room = TRAIN.CAPACITY * (1 + cars);
  for (const [item, n] of Object.entries(raw && typeof raw === "object" ? raw : {})) {
    const k = Math.min(room, Math.floor(Number(n)));
    if (!isItemId(item) || !(k > 0)) continue;
    out[item] = k;
    room -= k;
  }
  return out;
}

/** A saved leg, kept only if every rail of it is still there and both ends are stations. */
function cleanLeg(raw: unknown, station: (id: number) => boolean, rail: (id: number) => RailState | undefined) {
  const leg = raw as TrainLeg | null;
  const r = leg?.route;
  if (!leg || !r || !Array.isArray(r.steps) || !r.steps.length || !station(r.from) || !station(r.to)) return null;
  if (![leg.length, leg.t, r.out, r.in].every(Number.isFinite)) return null;
  if (!r.steps.every((s) => typeof s?.rail === "number" && rail(s.rail))) return null;
  const steps = r.steps.map((s) => ({ rail: s.rail, rev: !!s.rev }));
  return { route: { ...r, steps }, length: leg.length, t: Math.max(0, leg.t), lead: !!leg.lead };
}

/**
 * Trains from a save, checked field by field: a train whose home station is gone is dropped; one whose trip no longer
 * stands on the track (or whose station is gone) is put back at its home station, cargo and all.
 */
export function savedTrains(
  list: unknown[],
  machine: (id: number) => MachineState | undefined,
  rail: (id: number) => RailState | undefined,
): TrainState[] {
  const station = (id: unknown) => typeof id === "number" && machine(id)?.type === "train_station";
  const out: TrainState[] = [];
  for (const raw of list) {
    const t = raw as Partial<TrainState> | null;
    if (!t || typeof t.id !== "number" || !station(t.home)) continue;
    const home = t.home as number;
    const leg = cleanLeg(t.leg, station, rail);
    const at = leg ? null : station(t.at) ? (t.at as number) : home;
    const line = Number.isInteger(t.line) ? (t.line as number) : 1;
    const head = t.head === 1 ? 1 : 0;
    const cars = t.cars === 1 || t.cars === 2 ? t.cars : 0;
    out.push({
      id: t.id,
      home,
      line,
      at,
      head,
      leg,
      ...(station(t.origin) ? { origin: t.origin } : {}),
      cargo: cleanCargo(t.cargo, cars),
      ...(cars ? { cars } : {}),
      ...(t.twin === true ? { twin: true } : {}),
      ...(t.tank ? { tank: cleanTank(t.tank) } : {}),
      status: leg ? "moving" : "idle",
      wait: typeof t.wait === "number" && Number.isFinite(t.wait) ? Math.max(0, Math.min(30, t.wait)) : 0,
    });
  }
  // Two trains stopped at one station: the later one goes home (or is kept where it is if that is home).
  const seen = new Set<number>();
  for (const t of out) {
    if (t.at !== null && seen.has(t.at)) t.at = t.home;
    if (t.at !== null) seen.add(t.at);
  }
  return out;
}
