import { cargoNeeds, phaseDef } from "../../shared/campaign/phases";
import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { TECH_BY_ID, techNeeds } from "../../shared/data/tech";
import { t as op } from "../../shared/i18n/t";
import { projects } from "../../shared/industry/contracts";
import { analyze, type Issue, type Signal } from "../../shared/operator/diagnostics";
import { guidance } from "../campaign/campaignText";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
import { ScrollList } from "../holo/pages/scroll/scrollList";
import { pathButtons } from "./coach/route";
import { targets } from "./coach/targets";
import { colors, explain, icons, label } from "./inspect";

export class Desk {
  list = new ScrollList("diagnostics", { x: 654, y: 200, w: 562, h: 364 });
  issues: Issue[] = [];
  private next = -1;
  rates = false;
  draw(c: HoloContext) {
    const { ui, campaign: s, tech } = c;
    const phase = phaseDef(s);
    if (c.time >= this.next) {
      this.next = c.time + 1;
      this.issues = analyze([...c.machines()], c.map.feeds.pipes(), c.map.feeds.belts());
      const distance = (i: Issue) => Math.hypot(i.m.x - c.player.x, i.m.z - c.player.z);
      this.issues.sort((a, b) => distance(a) - distance(b));
    }
    ui.text(op("operator.operationsCenter"), 215, 132, { size: 23, bold: true, color: C.cyan });
    ui.button("lookup", op("operator.findProduct"), 655, 108, 284, 48, true, C.cyan, 16);
    ui.button("plan:turbine", op("operator.planSteam"), 951, 108, 287, 48, true, C.amber, 16);
    ui.text(`${s.phase}  /  ${phase.name}`, 36, 188, { size: 20, bold: true, maxW: 560 });
    let y = 218;
    const active = phase.objectives.find((o) => !s.done.includes(o.id));
    for (const o of phase.objectives) {
      const done = s.done.includes(o.id);
      ui.text((done ? "✓  " : o === active ? "▶  " : "○  ") + o.name, 36, y, {
        size: 16,
        color: done ? C.ok : o === active ? C.cyan : C.dim,
        maxW: 548,
      });
      y += 19;
    }
    const goal = guidance(s, c.project) ?? active?.hint;
    pathButtons(c);
    if (goal) ui.wrap(goal, 36, y + 4, 548, 17, { size: 14 });
    if (
      c.project !== undefined &&
      (c.project < projects.length ? projects[c.project]!.phase <= s.phase : s.phase === 9 && s.completed)
    )
      ui.button(
        "switch-rates",
        this.rates ? op("operator.cargo") : op("operator.rates"),
        450,
        384,
        145,
        33,
        true,
        C.amber,
        14,
      );
    else this.rates = false;
    if (this.rates) targets(c);
    else if (!s.completed && cargoNeeds(s).length) {
      ui.text(op("operator.cargoPlanBatch"), 36, 410, { size: 14, color: C.cyan, bold: true });
      cargoNeeds(s).forEach(([item, n, got], i) => {
        ui.button(
          `batch:${item}:${Math.max(1, n - got)}`,
          `${ITEMS[item].short}   ${got}/${n}`,
          36 + (i % 2) * 287,
          428 + Math.floor(i / 2) * 39,
          274,
          34,
          true,
          got >= n ? C.ok : C.cyan,
          15,
        );
      });
    }
    if (tech.active) {
      ui.button(
        `research-go:${tech.active}`,
        `K · ${TECH_BY_ID[tech.active].name}`,
        36,
        561,
        560,
        34,
        true,
        C.amber,
        16,
      );
      const needs = techNeeds(tech, tech.active);
      needs.forEach(
        ([id, n, got], i) =>
          void ui.button(
            `batch:${id}:${Math.max(1, n - got)}`,
            `${ITEMS[id].short} ${got}/${n}`,
            36 + (i * 564) / needs.length,
            604,
            554 / needs.length,
            42,
            true,
            got >= n ? C.ok : C.amber,
            14,
          ),
      );
    }
    ui.text(`${op("operator.diagnosticsLocate")}   ${this.issues.length}`, 654, 181, {
      size: 15,
      bold: true,
      color: C.cyan,
    });
    const start = this.list.fit("issues", this.issues.length, 6);
    if (!this.issues.length) ui.text(op("operator.noIssuesDetected"), 660, 240, { size: 18, color: C.ok });
    this.issues.slice(start, start + 6).forEach((issue, i) => {
      const { m, state, via } = issue;
      const y = 200 + i * 61;
      const hot = ui.region(`locate:${(via ?? m).id}`, 654, y, 562, 56);
      ui.fill(654, y, 562, 56, hot ? "#185a68" : "#061e2b");
      ui.text(`${icons[state]}  ${MACHINES[m.type].name} #${m.id}`, 666, y + 17, {
        size: 17,
        color: colors[state],
        bold: true,
        maxW: 410,
      });
      ui.text(`${Math.round(Math.hypot(m.x - c.player.x, m.z - c.player.z))} m  ›`, 1200, y + 17, {
        size: 15,
        align: "right",
      });
      ui.text(explain(issue), 666, y + 39, { size: 14, maxW: 532 });
    });
    this.list.draw(ui);
    (Object.keys(icons) as Signal[]).slice(0, 7).forEach(
      (id, i) =>
        void ui.text(`${icons[id]} ${label(id)}`, 654 + (i % 4) * 148, 591 + Math.floor(i / 4) * 34, {
          size: 14,
          color: colors[id],
          maxW: 143,
        }),
    );
  }
}
