import { ITEMS } from "../../shared/data/items";
import { getLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { entries } from "../../shared/vehicles/rover";
import type { Session } from "../session/Session";
import { alertText } from "./Monitor";
export class Widgets {
  private jobs = document.createElement("section");
  private warning = document.createElement("section");
  private refresh = 0;
  private page = 0;
  private previous = "";
  constructor() {
    this.jobs.id = "jobs";
    this.warning.id = "warning";
    document.querySelector("#hud")?.append(this.jobs, this.warning);
  }
  update(s: Session, dt: number) {
    const { tasks, monitor } = s.map;
    this.jobs.hidden = s.menu.isOpen || !tasks.counts.size;
    this.warning.hidden = s.menu.isOpen || !monitor.alerts.length;
    this.refresh -= dt;
    this.page += dt;
    if (this.refresh > 0) return;
    this.refresh = 0.25;
    const a = monitor.alerts[Math.floor(this.page / 5) % Math.max(1, monitor.alerts.length)];
    if (a) this.warning.textContent = `⚠  ${alertText(a, s.player.pos.x, s.player.pos.z)}`;
    if (this.jobs.hidden) return;
    const { names, total } = tasks.totals(s.blueprints.list);
    const items = entries(total);
    if (!names.length) {
      this.jobs.hidden = true;
      return;
    }
    const compact = innerWidth < 1100 || innerHeight < 740;
    const lines = innerWidth < 620 || innerHeight < 520 ? 2 : compact ? 4 : 7;
    const goals = compact ? 1 : 3;
    const pages = Math.max(1, Math.ceil(items.length / lines), Math.ceil(names.length / goals));
    const i = Math.floor(this.page / 5) % pages;
    const pageOf = <T>(rows: T[], size: number) => {
      const first = (i % Math.max(1, Math.ceil(rows.length / size))) * size;
      return rows.slice(first, first + size);
    };
    const key = JSON.stringify([getLocale(), i, lines, names, items.map(([id, need]) => [id, need, s.inventory[id]])]);
    if (this.previous === key) return;
    this.previous = key;
    const title = document.createElement("b");
    title.textContent = t("hudMore.tasksTitle", { page: pages > 1 ? `${i + 1}/${pages}` : "" });
    this.jobs.replaceChildren(title);
    for (const name of pageOf(names, goals)) {
      const p = document.createElement("strong");
      p.textContent = name;
      this.jobs.append(p);
    }
    for (const [id, need] of pageOf(items, lines)) {
      const p = document.createElement("div"),
        n = document.createElement("span"),
        have = s.inventory[id] ?? 0;
      p.textContent = ITEMS[id].short;
      n.textContent = `${have} / ${need}`;
      if (have >= need) p.className = "ready";
      p.append(n);
      this.jobs.append(p);
    }
  }
}
