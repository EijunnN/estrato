import { diagnosis, shortage } from "../control/status";
import { MACHINES } from "../data/machines";
import { isPump } from "../engineering/power";
import { limit } from "../hydraulics/lines";
import { t } from "../i18n/t";
import type { BeltState, MachineState, PipeState } from "../net/protocol";
import { speedMult } from "../overclock/overclock";
import { stall } from "../petro/process";
import { isPlant } from "../petro/types";
import { isConsumer, isGenerator } from "../rules/network";
import { cycleOf, extraFull, fluidShort, MAKERS, missing, outputFull } from "../rules/production";
import { isStore } from "../storage/types";

export function signal(m: MachineState) {
  if (m.standby) return "off";
  if (m.shed || m.tripped || m.adrift || (m.temperature ?? 0) >= 85 || (isConsumer(m) && !m.powered)) return "fault";
  if (m.working) return "run";
  if (isGenerator(m)) return shortage(m) ? "fault" : "idle";
  if (isPlant(m.type)) {
    const reason = stall(m)?.why;
    if (reason === "recipe") return "setup";
    if (reason === "outlet" || reason === "output") return "full";
    return reason ? "input" : "idle";
  }
  if (MAKERS.has(m.type)) {
    const c = cycleOf(m);
    if (!c) return m.type === "smelter" ? "input" : "setup";
    if (outputFull(m, c) || extraFull(m, c)) return "full";
    if (missing(m, c) || fluidShort(m, c)) return "input";
  }
  if (isStore(m.type) && Object.values(m.items).reduce((a, b) => a + b, 0) >= MACHINES[m.type].capacity) return "full";
  if (diagnosis(m) === t("status.outputFull")) return "full";
  return "idle";
}
export type Signal = ReturnType<typeof signal>;
export interface Issue {
  m: MachineState;
  state: Signal | "pipe";
  why: string;
  limit?: number;
  via?: MachineState;
}
export function analyze(ms: MachineState[], pipes: Iterable<PipeState>, belts: Iterable<BeltState>) {
  const issues = new Map<number, Issue>();
  const incoming = new Map<number, number[]>();
  const caps = new Map<number, number>();
  const add = (id: number, src: number) => {
    const a = incoming.get(id) ?? [];
    a.push(src);
    incoming.set(id, a);
  };
  for (const b of belts) add(b.to, b.from);
  for (const p of pipes) {
    for (const id of [p.a, p.b]) caps.set(id, (caps.get(id) ?? 0) + limit(p.grade));
    if (p.flow > 0) add(p.rev ? p.a : p.b, p.rev ? p.b : p.a);
  }
  for (const m of ms) {
    const state = signal(m);
    if (state === "full" || state === "setup" || state === "fault" || state === "input") {
      issues.set(m.id, {
        m,
        state,
        why:
          state === "fault" && isConsumer(m) && !m.powered && !m.shed && !m.tripped
            ? t("status.noPower")
            : (diagnosis(m) ?? t(state === "full" ? "status.outputFull" : "status.emptyInput")),
      });
      continue;
    }
    const cap = caps.get(m.id);
    if (state !== "off" && cap && isPump(MACHINES[m.type].item) && cap < MACHINES[m.type].rate * speedMult(m))
      issues.set(m.id, { m, state: "pipe", why: "", limit: cap * 60 });
  }
  // Follow transport nodes without treating an unrelated stopped factory as the cause.
  const byId = new Map(ms.map((m) => [m.id, m]));
  for (const i of issues.values()) {
    if (i.state !== "input") continue;
    const seen = new Set([i.m.id]);
    const queue = [...(incoming.get(i.m.id) ?? [])];
    for (let k = 0; k < queue.length && k < 48; k++) {
      const id = queue[k]!;
      if (seen.has(id)) continue;
      seen.add(id);
      const node = byId.get(id);
      if (!node) continue;
      if (issues.get(id)?.state === "fault" || node.standby) {
        i.via = node;
        break;
      }
      if (!node.working) queue.push(...(incoming.get(id) ?? []));
    }
  }
  return [...issues.values()];
}
