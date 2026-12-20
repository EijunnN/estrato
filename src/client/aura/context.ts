import { LAST_EXPANSION } from "../../shared/campaign/expansions";
import { nextStep } from "../../shared/codex/nextStep";
import { diagnosis } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import { t } from "../../shared/i18n/t";
import { assignment, taskHint } from "../campaign/signal/assignment";
import { fault, lostPower } from "../campaign/signal/line";
import type { Session } from "../session/Session";
import type { WorldScene } from "../world/WorldScene";
import { type Hint, type Node, tutorial } from "./guide";
import type { Line } from "./lines";

export function phaseHint(s: Session, ms: Node[]): Hint {
  const { campaign, inventory, tech, gear } = s;
  const n = campaign.phase;
  const action = nextStep({
    campaign,
    tech,
    gear,
    inventory,
    machines: ms,
    player: s.player.pos,
    structures: s.structures.all.values(),
    cables: s.machines.cableStates(),
    pipes: [...s.pipes.laid.values()].map((p) => p.state),
    train: s.railway.trains.hasRoute(),
  });
  return {
    line:
      n === 9
        ? campaign.completed
          ? "dawn_final"
          : "phase9"
        : n === 8
          ? campaign.completed
            ? "horizon"
            : "phase8"
          : campaign.completed
            ? n === 7
              ? "departure"
              : "complete"
            : ((["phase1", "phase2", "phase3", "phase4", "phase5", "phase6", "phase7"] as const)[n - 1] ?? "phase1"),
    action:
      campaign.completed && n >= 4 && n < LAST_EXPANSION
        ? t("auraDo.nextPhase", { n: n + 1 })
        : n === 9
          ? t("auraDo.horizon")
          : action || t("auraDo.colony"),
  };
}

export function guidance(h: Hint, s: Session) {
  const { sel } = s.menu;
  if (h.craft) {
    const r = RECIPE_BY_ID.get(h.craft)!;
    if (sel.page !== "craft") return "tab:craft";
    if (sel.searching || sel.search) return "";
    if (sel.category !== r.category) return `cat:${r.category}`;
    if (sel.recipe !== r.id) return `recipe:${r.id}`;
    return "make:1";
  }
  if (h.use) {
    if (sel.page !== "inventory") return "tab:inventory";
    if (sel.item !== h.use) return `item:${h.use}`;
    return h.use === "cable" ? "wire" : h.use === "belt" ? "lay" : "place";
  }
  if (h.button === "research")
    return sel.page !== "tech" ? "tab:tech" : sel.tech !== "logistics" ? "node:logistics" : "research";
  if (typeof h.target === "object" && sel.machine === h.target.machine.id && sel.page === "machine")
    return h.button ?? "";
  return "";
}

export function training(s: Session, ms: Node[], flags: ReadonlySet<string>, crew: boolean) {
  return tutorial({
    inv: s.inventory,
    tech: s.tech,
    machines: ms,
    cables: [...s.machines.cableStates()],
    belts: [...s.belts.states()],
    queue: s.queue.jobs,
    moved: flags.has("move"),
    scanned: flags.has("scan"),
    visited: flags.has("visit"),
    crew,
    wiring: s.wire.midSpan,
    laying: s.laying.midSpan,
    placing: s.wire.active ? "cable" : s.laying.active ? "belt" : s.build.item,
  });
}

export function crewHint(s: Session) {
  if (s.campaign.phase === 1 && assignment.has(s)) {
    const item = assignment.get(s);
    if (item === "ferrite_ingot" && !s.tech.unlocked.includes("logistics")) return;
    return taskHint(item, s.inventory, [...s.machines.footprints()]);
  }
}
export function discovery(s: Session, scene: WorldScene): Hint | undefined {
  const { x, z } = s.player.pos;
  if (scene.world.anomalies.at(x, z)) return { line: "anomaly", action: t("auraDo.anomaly") };
  if (s.player.gravity > 0 && s.player.gravity < 1) return { line: "lowgrav", action: t("auraDo.lowGravity") };
}

export function warning(s: Session, scene: WorldScene, m: Node | null): Hint | undefined {
  const { x, z } = s.player.pos;
  if (!s.gear.face && (s.health.toxic || scene.world.biomeWeights(x, z)[3] > 0.25))
    return { line: "danger", action: t("auraDo.danger") };
  if (s.menu.isOpen) return;
  const p = s.interaction.prompt;
  if ((s.build.active || s.laying.active || s.wire.active) && p?.key === "✕") return { line: "bad", action: p.label };
  if (m && !m.working && !s.hotbar.placingItem) {
    if (s.campaign.phase === 1 && !s.tech.sandbox) {
      const outage = lostPower(m, s.machines.footprints(), s.machines.cableStates());
      if (outage) return outage;
    }
    const why = diagnosis(m);
    if (!why || why === t("status.noDemand") || ["logic_sensor", "power_switch", "sign_panel"].includes(m.type)) return;
    const line: Line = why === t("status.noPower") ? "power" : why === t("status.noFuel") ? "fuel" : "idle";
    return { line, action: t("auraDo.check", { name: MACHINES[m.type].name, why }), target: { machine: m } };
  }
  if (!m && !s.hotbar.placingItem && fault.has(s)) return fault.get(s);
  if (Object.values(s.inventory).some((n) => n >= 999)) return { line: "full", action: t("auraDo.full") };
}

export function highlight(ui: import("../holo/HoloUI").HoloUI, id: string) {
  const r = ui.regionById(id);
  if (!r) return;
  const { x, y, w, h } = r;
  ui.ctx.save();
  ui.ctx.shadowColor = "#57fce7";
  ui.ctx.shadowBlur = 10;
  ui.stroke(x + 2, y + 2, w - 4, h - 4, "#69ffe5", 3 + Math.sin(performance.now() * 0.006));
  ui.ctx.restore();
}
