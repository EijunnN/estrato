import { MACHINES } from "../../../shared/data/machines";
import { techDone } from "../../../shared/data/tech";
import { t as op } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { analyze } from "../../../shared/operator/diagnostics";
import type { Hint } from "../../aura/guide";
import type { Session } from "../../session/Session";
import { explain } from "../inspect";

export function induction(s: Session, flags: ReadonlySet<string>): Hint | undefined {
  if (s.tech.sandbox || flags.has("success")) return;
  if (!flags.has("scan"))
    return {
      line: "scan",
      action: op("operator.vSurveyThisColonySResources"),
    };
  if (!flags.has("visit")) {
    const { x, z } = s.player.pos;
    let best = Infinity,
      nearest: MachineState | undefined;
    for (const m of s.machines.footprints()) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < best && (MACHINES[m.type].drawKW || MACHINES[m.type].outputKW || m.type === "nexus")) {
        best = d;
        nearest = m;
      }
    }
    if (nearest) return { line: "visit", action: `E · ${MACHINES[nearest.type].name}`, target: { machine: nearest } };
  }
  if (!flags.has("ops"))
    return {
      line: "crew",
      silent: true,
      headline: op("operator.theColonyIsAlreadyOperating"),
      action: op("operator.pCheckYourObjectiveAndLocate"),
    };
}
export class Operations {
  private zone = "";
  private zoneAt = 0;
  private warning = "";
  private warningAt = 0;
  discover(h: Hint | undefined, time: number) {
    if (this.zone !== (h?.line ?? "")) {
      this.zone = h?.line ?? "";
      this.zoneAt = time;
    }
    if (time - this.zoneAt < 12) return h;
  }
  alert(problem: Hint | undefined, time: number, veteran: boolean) {
    const key = problem?.action ?? "";
    if (this.warning !== key) {
      this.warning = key;
      this.warningAt = time;
    }
    const elapsed = time - this.warningAt;

    if (
      problem &&
      (!veteran || problem.line === "danger") &&
      (problem.line === "danger" || (elapsed > 2 && elapsed < 10))
    )
      return problem;
  }
  private next = 0;
  private until = 0;
  private tip?: Hint;
  private activeIssue?: string;
  private critical = false;
  private previous = new Set<number>();
  private reported = new Map<string, number>();
  private since = new Map<string, number>();
  check(s: Session, now: number, critical: boolean): Hint | undefined {
    if (s.menu.isOpen || s.tech.sandbox) return;
    if (critical !== this.critical) {
      this.until = 0;
      this.next = 0;
      this.critical = critical;
    }
    if (now < this.next) return now < this.until ? this.tip : undefined;
    this.next = now + 3;
    const ms = [...s.machines.footprints()];
    const issues = analyze(
      ms,
      Array.from(s.pipes.laid.values(), (p) => p.state),
      s.belts.states(),
    );
    const pos = s.player.pos;
    const distance = (m: { x: number; z: number }) => Math.hypot(m.x - pos.x, m.z - pos.z);
    const ids = new Set(issues.map((i) => `${i.state}:${i.m.id}`));
    for (const k of this.since.keys()) if (!ids.has(k)) this.since.delete(k);
    for (const id of ids) if (!this.since.has(id)) this.since.set(id, now);
    const pumps = ms.filter((m) => m.type.startsWith("pump"));
    const added = pumps.find((m) => !this.previous.has(m.id) && distance(m) < 24);
    this.previous = new Set(pumps.map((m) => m.id));
    if (this.activeIssue && !ids.has(this.activeIssue)) this.tip = undefined;
    if (now < this.until) return this.tip;
    if (now < this.until + 25 && this.until) return;
    const offer = (key: string, h: Hint, issue?: string) => {
      if (now < (this.reported.get(key) ?? 0)) return;
      this.reported.set(key, now + 240);
      this.until = now + 10;
      this.activeIssue = issue;
      this.tip = { ...h, silent: true };
      return this.tip;
    };
    if (!critical && added)
      return offer("pump", {
        line: "generator",
        headline: op("operator.pumpsConsumePowerToMoveWater"),
        action: op("operator.pPlanSteamWithWaterAnd"),
        target: { machine: added },
      });
    if (
      !critical &&
      now >= (this.reported.get("steam") ?? 0) &&
      !techDone(s.tech, "steam") &&
      ms.filter((m) => m.type === "generator").length >= 3
    )
      return offer("steam", {
        line: "generator",
        headline: op("operator.severalGeneratorsDependOnSolidFuel"),
        action: op("operator.kResearchSteamToIncreaseOutput"),
      });
    let nearest: (typeof issues)[number] | undefined;
    for (const i of issues) {
      if (critical && i.state !== "fault") continue;
      if (now - this.since.get(`${i.state}:${i.m.id}`)! < 8 || distance(i.m) > 150) continue;
      if (!nearest || distance(i.m) < distance(nearest.m)) nearest = i;
    }
    if (nearest)
      return offer(
        nearest.state,
        {
          line: "idle",
          headline: `${MACHINES[nearest.m.type].name} · ${explain(nearest)}`,
          action: op("operator.pLocateOnMap"),
          target: { machine: nearest.via ?? nearest.m },
        },
        `${nearest.state}:${nearest.m.id}`,
      );
  }
}
