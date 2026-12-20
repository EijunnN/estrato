import { dischargeRate, priority } from "../../shared/grid/electric";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { drawOf } from "../../shared/overclock/overclock";
import { isBattery, isBeam, isGenerator, isRenewable } from "../../shared/rules/network";
import type { MachineSim } from "../machines/MachineSim";
import type { PowerOut } from "../machines/power";

// Flood from supply at each protection level. A parallel feed bypasses a breaker,
// while a serial path is only live at the least protected priority along that path.
export function sectors(sim: MachineSim, groups: number[][], live: CableState[]) {
  const links = new Map<number, number[]>();
  const connect = (a: number, b: number) => {
    const row = links.get(a);
    if (row) row.push(b);
    else links.set(a, [b]);
  };
  for (const { a, b } of live) {
    connect(a, b);
    connect(b, a);
  }
  for (const ids of groups) {
    const list = ids.map((id) => sim.all.get(id)!);
    const switches = list.filter((m) => m.type === "breaker");
    const rank = new Map<number, number>();
    if (switches.length) {
      const sources = list.filter((m) => isGenerator(m) || isRenewable(m) || isBeam(m));
      if (!sources.length) sources.push(...list.filter(isBattery));
      for (let p = 1; p <= 5; p++) {
        const queue = sources.slice(),
          seen = new Set(queue.map((m) => m.id));
        for (const m of queue) {
          if (!rank.has(m.id)) rank.set(m.id, p);
          for (const id of links.get(m.id) ?? []) {
            if (seen.has(id)) continue;
            const n = sim.all.get(id);
            if (!n || (n.type === "breaker" && priority(n.gridPriority) > p)) continue;
            seen.add(id);
            queue.push(n);
          }
        }
      }
    }
    for (const m of list) {
      const next = rank.get(m.id);
      if (m.sector !== next) {
        m.sector = next;
        sim.touch(m.id);
      }
    }
  }
}
export function configure(sim: MachineSim, m: MachineState, id: unknown, value: unknown) {
  if (typeof value !== "number" || priority(value) !== value || (id !== undefined && typeof id !== "number")) return;
  const b = sim.all.get(id ?? m.id);
  if (b?.type !== "breaker") return;
  if (m !== b && (m.type !== "control_room" || !sim.networkOf(m.id).includes(b))) return;
  b.gridPriority = value;
  sim.touch(b.id);
  sim.regroup();
}
export function allocate(
  members: MachineState[],
  wanting: MachineState[],
  requested: number,
  kw: number,
  out: PowerOut,
  stock: number,
  batteries: MachineState[],
) {
  const managed = members.some((m) => m.type === "breaker");
  if (!managed && !members.some((m) => m.shed || m.type === "substation" || m.type === "control_room"))
    return requested;
  // Reconnecting a branch needs five seconds of reserve. Live branches can still use every joule.
  let ceiling = kw;
  if (managed && stock > 0 && wanting.some((m) => m.shed)) {
    const reserve = batteries.reduce((sum, b) => sum + Math.min(dischargeRate(b), (b.charge ?? 0) * 200), 0);
    const live = wanting.reduce((sum, m) => sum + (m.shed ? 0 : drawOf(m)), 0);
    ceiling = Math.min(kw, Math.max(live, kw - stock + reserve));
  }
  let demand = requested,
    limit = 5;
  if (managed && requested > ceiling) {
    const tiers = [0, 0, 0, 0, 0, 0];
    for (const m of wanting) {
      const p = m.sector ?? 1;
      tiers[p] = tiers[p]! + drawOf(m);
    }
    // Keep the most important active tier running proportionally if it alone exceeds supply.
    for (; limit > 1 && demand > ceiling; limit--) {
      const remove = tiers[limit]!;
      if (remove >= demand && kw > 0) break;
      demand -= remove;
    }
  }
  const loads = limit < 5 ? new Set(wanting) : undefined;
  let cut = 0,
    branches = 0;
  for (const m of members) {
    const off = managed && (m.sector ?? 1) > limit;
    const cutKW = off && loads?.has(m) ? drawOf(m) : undefined;
    if (!!m.shed !== off || m.cutKW !== cutKW) {
      m.cutKW = cutKW;
      m.shed = off;
      out.dirty(m.id);
    }
    if (m.type === "breaker") {
      branches++;
      if (off) cut++;
    }
  }
  for (const m of members) {
    if (m.type !== "control_room" && m.type !== "substation") continue;
    const old = m.meter;
    if (
      old?.kw === Math.round(kw) &&
      old.requested === Math.round(requested) &&
      old.cut === cut &&
      old.branches === branches
    )
      continue;
    m.meter = { kw: Math.round(kw), requested: Math.round(requested), cut, branches };
    out.dirty(m.id);
  }
  return Math.max(0, demand);
}
