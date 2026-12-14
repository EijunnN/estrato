import { DAWN, ROLES, requirements, type Summary } from "../../shared/horizon/dawn";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { t } from "../../shared/i18n/t";
import type { Ctx } from "./Horizon";

/** Turn one of the three keys. Turning one twice, or once the sequence runs, changes nothing. */
export function arm(c: Ctx, m: HorizonCommand): string | undefined {
  const { h, a } = c;
  const d = h.dawn;
  if (d.done) return t("deepOps.inService");
  if (d.at) return;
  const role = Number.isInteger(m.index) ? ROLES[m.index as number] : undefined;
  if (!role) return t("deepOps.unknownRole");
  const unmet = requirements(h).filter((q) => !q.ok);
  if (unmet.length && !c.free) return t("deepOps.unmet", { list: unmet.map((q) => q.name).join(", ") });
  const i = m.index as number;
  if (d.armed[i] && h.clock - d.armed[i]! <= DAWN.ARM_S) return;
  const zone =
    a.zone === "eva" ? "station" : a.zone === "umbra" ? (h.umbra?.at === "deep" ? "deep" : "station") : a.zone;
  // From its own region the key turns at once; from anywhere else AURA covers the station after a moment.
  d.armed[i] = h.clock + (zone === role.zone ? 0 : DAWN.ASSIST_S);
  d.by[i] = zone === role.zone ? c.name : `AURA · ${c.name}`;
}

function summary(h: HState, crew: string[]): Summary {
  const { data, probesLost, trips, freight, rescues, deliveredMJ, peakKW } = h.ledger;
  return {
    ...{ clock: h.clock, data, probesLost, trips, freight, rescues, deliveredMJ, peakKW, crew },
    arcs: h.grid.sectors.reduce((n, s) => n + s.arc, 0),
    blocks: h.base.length,
    receivers: h.grid.rx,
  };
}

/**
 * `dt` seconds of the commissioning: how long cooling and delivery have held, keys that lapse, and the sequence
 * itself, which starts once (when the three keys are turned) and ends once. Returns what just happened.
 */
export function dawnTick(
  h: HState,
  dt: number,
  crew: () => string[],
  receivers: number,
  free = false,
): "start" | "done" | undefined {
  const d = h.dawn;
  if (d.done) return;
  if (d.at) {
    if (h.clock - d.at < DAWN.S) return;
    d.done = true;
    d.summary = { ...summary(h, crew()), receivers: h.grid.rx + receivers };
    return "done";
  }
  const on = h.grid.sectors.filter((s) => s.on);
  const cool = on.length > 0 && on.every((s) => s.heat < DAWN.COOL_MAX);
  d.coolS = cool ? Math.min(DAWN.COOL_S, d.coolS + dt) : 0;
  const used = h.grid.flow.orbit + h.grid.flow.ground;
  d.flowS = used >= DAWN.FLOW_MW ? Math.min(DAWN.FLOW_S, d.flowS + dt) : 0;
  if (!free && d.armed.some(Boolean) && requirements(h).some((q) => !q.ok)) {
    d.armed.fill(0);
    d.by.fill("");
    return;
  }
  for (let i = 0; i < 3; i++) {
    if (d.armed[i] && h.clock - d.armed[i]! > DAWN.ARM_S) {
      d.armed[i] = 0;
      d.by[i] = "";
    }
  }
  if (d.armed.every((t) => t > 0 && t <= h.clock)) {
    d.at = h.clock;
    return "start";
  }
}
