import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import {
  type GridCharge,
  holds,
  LOGIC,
  LOGIC_TYPES,
  measure,
  readable,
  sanitizeLogic,
  sanitizeText,
} from "../../shared/logic/logic";
import type { LogicClientMsg } from "../../shared/logic/msgs";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";
import { tankAlarm } from "../../shared/petro/status";
import { isBigTank } from "../../shared/petro/types";
import { isBattery } from "../../shared/rules/network";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";

/** Players work a logic piece from this far beyond its footprint (as any machine). */
const USE_REACH = 4.5;
/** Seconds between evaluations of the logic network. */
const EVERY = 0.25;

/**
 * The logic network (shared/logic): four times a second every sensor reads its storage, tank or battery (the nearest
 * one; with none, the batteries of the power network it is cabled to) and puts its condition on its channel; every
 * power switch on a channel opens or closes with it (the power networks are worked out again), every sign shows it.
 */
export class LogicSystem {
  private wait = 0;

  constructor(
    private readonly d: BuildDeps,
    private readonly sim: () => MachineSim,
  ) {}

  handles(msg: ClientMsg): msg is LogicClientMsg {
    return msg.t === "logic_set" || msg.t === "logic_toggle";
  }

  handle(p: ServerPlayer, msg: LogicClientMsg) {
    const sim = this.sim();
    const m = typeof msg.id === "number" ? sim.all.get(msg.id) : undefined;
    if (!m || !LOGIC_TYPES.has(m.type)) return;
    if (Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH) return;
    if (msg.t === "logic_toggle") {
      if (m.type !== "power_switch") return;
      if (m.logic?.ch)
        return this.d.send(p, { t: "built", ok: false, reason: t("plant.logicChannel", { ch: m.logic.ch }) });
      this.setOpen(m, !m.open);
    } else {
      const cfg = msg.cfg && typeof msg.cfg === "object" ? msg.cfg : {};
      m.logic = sanitizeLogic(m.type, { ...m.logic, ...cfg }, m.logic);
      if (m.type === "sign_panel" && typeof msg.text === "string") m.text = sanitizeText(msg.text);
      this.wait = 0; // the new settings show at once
    }
    sim.touch(m.id);
  }

  tick(dt: number) {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = EVERY;
    const sim = this.sim();
    const pieces = [...sim.all.values()].filter((m) => LOGIC_TYPES.has(m.type));
    if (!pieces.length) return;
    const on: boolean[] = Array(LOGIC.CHANNELS + 1).fill(false);
    for (const m of pieces) {
      if (m.type !== "logic_sensor" || !m.logic) continue;
      const target = this.relink(m);
      const v = measure(m.logic, target, target ? null : this.grid(m));
      const signal = m.logic.metric ? !!target && !!tankAlarm(target) : v !== null && holds(m.logic, v);
      this.show(m, signal, v === null ? undefined : Math.round(v * 10) / 10);
      if (signal) on[m.logic.ch] = true;
    }
    for (const m of pieces) {
      const ch = m.logic?.ch ?? 0;
      if (m.type === "power_switch") {
        if (ch > 0) this.setOpen(m, m.logic?.invert ? !on[ch] : !!on[ch]);
        this.show(m, ch > 0 && !!on[ch], undefined);
      } else if (m.type === "sign_panel" && m.logic) {
        const target = m.logic.metric ? this.relink(m) : undefined;
        const v = target ? measure(m.logic, target, null) : null;
        this.show(m, ch > 0 && !!on[ch], v === null ? undefined : Math.round(v * 10) / 10);
      }
    }
  }

  private setOpen(m: MachineState, open: boolean) {
    if (!!m.open === open) return;
    if (open) m.open = true;
    else delete m.open;
    this.sim().regroup();
    this.sim().touch(m.id);
  }

  /** What players see of a piece: its signal and its reading (sent only when they change). */
  private show(m: MachineState, signal: boolean, reading: number | undefined) {
    if (!!m.signal === signal && m.reading === reading) return;
    if (signal) m.signal = true;
    else delete m.signal;
    if (reading === undefined) delete m.reading;
    else m.reading = reading;
    this.sim().touch(m.id);
  }

  /** The storage, tank or battery a sensor or sign reads: the one it had while it stands in reach, else the nearest. */
  private relink(m: MachineState): MachineState | undefined {
    const all = this.sim().all;
    const reach = (t: MachineState) => Math.hypot(t.x - m.x, t.z - m.z) - MACHINES[t.type].radius;
    const eligible = (t: MachineState) =>
      m.type === "logic_sensor" && m.logic?.metric ? isBigTank(t.type) : readable(t);
    const kept = m.link === undefined ? undefined : all.get(m.link);
    if (kept && eligible(kept) && reach(kept) <= LOGIC.LINK_RADIUS) return kept;
    let best: MachineState | undefined;
    for (const t of all.values())
      if (eligible(t) && reach(t) <= LOGIC.LINK_RADIUS && (!best || reach(t) < reach(best))) best = t;
    if (m.link !== best?.id) {
      if (best) m.link = best.id;
      else delete m.link;
      this.sim().touch(m.id);
    }
    return best;
  }

  /** The batteries of the power network a sensor is cabled to (null: no cable). */
  private grid(m: MachineState): GridCharge | null {
    if (!this.sim().cablesOf(m.id).length) return null;
    const cells = this.sim().networkOf(m.id).filter(isBattery);
    return {
      stored: cells.reduce((n, b) => n + (b.charge ?? 0), 0),
      store: cells.reduce((n, b) => n + MACHINES[b.type].capacity, 0),
    };
  }
}
