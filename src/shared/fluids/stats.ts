import { MACHINES } from "../data/machines";
import { limit } from "../hydraulics/lines";
import type { MachineState, PipeState } from "../net/protocol";
import { speedMult } from "../overclock/overclock";
import { flangeFluid, processOf, stall } from "../petro/process";
import { isBurner, isPlant } from "../petro/types";
import { FLUIDS, type FluidKind } from "./kinds";
import { headOf, type Tap } from "./taps";
import { type Circuit, circuitFluid, nodeKey, tapsOf } from "./topology";

/** How a circuit is doing, in one word: all well, its tanks full, short of fluid, or something blocks it. */
export type NetState = "ok" | "full" | "short" | "blocked";

/** One circuit, summed up for the network view: figures in litres per minute, litres and metres. */
export interface NetStats {
  fluid: FluidKind | null;
  /** What its sources make now, what they could make flat out, what its sinks ask for. */
  made: number;
  capacity: number;
  used: number;
  /** What really moves: the fluid leaving its sources and tanks. */
  flow: number;
  stored: number;
  room: number;
  /** How far above its lowest flange the fluid can climb (Infinity: no limit). */
  head: number;
  /** The fullest pipe, if one runs at its limit. */
  neck: PipeState | null;
  machines: number;
  pipes: number;
  metres: number;
  state: NetState;
}

/** Litres per minute a tap gives or takes at full speed. */
function nominal(t: Tap): number {
  const m = t.m;
  const def = MACHINES[m.type];
  if (isPlant(m.type)) {
    const f = flangeFluid(m, t.lane);
    const r = processOf(m);
    return f && r ? (f.litres * 60) / r.seconds : 0;
  }
  if (isBurner(m.type)) {
    if (t.fluid === "water" || !t.fluid) return t.fluid === "water" ? def.rate * 60 : 0;
    return (def.outputKW / 1000 / def.fuelEfficiency / FLUIDS[t.fluid].mj) * 60;
  }
  return def.rate * 60 * speedMult(m) * (m.rich ?? 1);
}

export function circuitStats(
  c: Circuit,
  machines: ReadonlyMap<number, MachineState>,
  height: (node: number) => number = () => 0,
): NetStats {
  const taps = tapsOf(c, machines);
  const s: NetStats = {
    ...{ fluid: circuitFluid(taps), made: 0, capacity: 0, used: 0, flow: 0, stored: 0, room: 0 },
    ...{ head: 0, neck: null, machines: new Set(taps.map((t) => t.m.id)).size, pipes: c.pipes.length, metres: 0 },
    state: "ok",
  };
  let blocked = false;
  let low = Number.POSITIVE_INFINITY;
  let top = Number.NEGATIVE_INFINITY;
  const giving = new Set<number>();
  for (const t of taps) {
    const m = t.m;
    const y = height(nodeKey(m.id, t.lane));
    low = Math.min(low, y);
    if (t.role === "source") {
      const flat = nominal(t);
      s.capacity += flat;
      if (m.working || (isPlant(m.type) && !stall(m))) s.made += flat * (isBurner(m.type) ? m.load : 1);
      top = Math.max(top, y + headOf(t));
      giving.add(m.id);
      if (isPlant(m.type) && stall(m)?.why === "outlet") blocked = true;
    } else if (t.role === "sink") {
      s.used += nominal(t) * (isBurner(m.type) ? m.load : m.standby ? 0 : 1);
      if (m.dry) blocked = true;
    } else if (t.role === "buffer") {
      s.stored += m.water;
      s.room += t.cap - m.water;
      if (m.water > 0) top = Math.max(top, y + headOf(t));
      if ((m.flow ?? 0) < 0) giving.add(m.id);
      if (m.dry) blocked = true;
    }
  }
  for (const e of c.edges)
    if (e.link?.lift && machines.get(e.owner ?? -1)?.powered) top = Math.max(top, height(e.b) + e.link.lift);
  s.head = Number.isFinite(top) ? Math.max(0, top - low) : top > 0 ? Number.POSITIVE_INFINITY : 0;
  for (const p of c.pipes) {
    s.metres += p.length;
    if (giving.has(p.a) || giving.has(p.b)) s.flow += p.flow * 60;
    const share = p.flow / limit(p.grade);
    if (share >= 0.995 && (!s.neck || share > s.neck.flow / limit(s.neck.grade))) s.neck = p;
  }
  s.flow = Math.min(s.flow, Math.max(s.made, s.flow));
  const full = s.capacity > 0 && s.made < s.capacity - 0.5 && s.room < 1 && s.used < s.capacity;
  s.state = blocked ? "blocked" : s.used > s.made + 0.5 && s.stored < 1 ? "short" : full ? "full" : "ok";
  return s;
}
