import { onLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { bonus, contract, projects, unlocked } from "../../shared/industry/contracts";

import type { Input } from "../core/Input";
import { translateDom } from "../i18n/dom";
import type { Session, Welcome } from "../session/Session";
import { Journal } from "./journal/Journal";
import { journalPage } from "./journal/page";
import { order, stats } from "./readout";

export class IndustryPanel {
  private panel = document.createElement("dialog");
  private get report() {
    return this.s.industry;
  }
  private showingStats = false;
  private history = false;
  private journal: Journal;
  get isOpen() {
    return this.panel.open;
  }
  constructor(
    private s: Session,
    input: Input,
    w: Welcome,
  ) {
    const d = this.panel;
    this.journal = new Journal(s);
    d.id = "industry";
    d.innerHTML = `<header><b>R·I·G　 /　 <span data-t="industry.title"></span></b><button id="journal"></button><button id="metrics"></button><button id="leave">ESC ×</button></header>
 <h2></h2><article></article><footer><span></span><button id="order"></button></footer>`;
    document.body.append(d);
    translateDom(d); // the title follows the language with the rest of the page (i18n/dom.ts)
    onLocale(() => {
      if (d.isConnected && d.open) this.draw();
    });
    const close = () => {
      d.close();
      input.requestLock();
    };
    d.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    d.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape" || e.code === "KeyI") {
        e.preventDefault();
        if (!e.repeat) close();
      }
    };
    d.querySelector("button#leave")?.addEventListener("click", close);
    d.querySelector("#journal")?.addEventListener("click", () => {
      this.history = !this.history;
      this.draw();
    });
    d.querySelector("article")?.addEventListener("click", (e) => {
      if (!this.history || !(e.target instanceof Element) || e.target.id !== "consent") return;
      if (!this.journal.data) this.journal.enable();
      else if (window.confirm(t("operator.confirmErase"))) this.journal.clear();
      this.draw();
    });
    d.querySelector("#metrics")?.addEventListener("click", () => {
      this.showingStats = !this.showingStats;
      this.history = false;
      this.draw();
    });
    d.querySelector("#order")?.addEventListener("click", () => {
      const r = this.report;
      if (r) s.net.send({ t: "industry", active: !r.active, revision: r.revision });
    });
    s.industry = w.industry;
    s.net.on("industry", ({ report }) => {
      this.journal.report(report);
      if (report.received && !this.report?.received && s.campaign.phase === 1 && !s.tech.sandbox)
        s.toast(t("operator.newBelt"), "#81ffed");
      if (report.opened && !this.report?.opened && contract(report.step, report.classic).rail)
        s.toast(t("operator.openHint"), "#81ffed");
      if (report.step > (this.report?.step ?? 0)) s.toast(t("industry.complete"), "#ffcd72");
      s.industry = report;
      if (d.open && !this.history) this.draw();
    });
    let pending = s.campaign.industryPending;
    s.net.on("campaign", ({ campaign }) => {
      if (!pending && campaign.industryPending) s.toast(t("industry.unlocked"), "#61ffed");
      pending = campaign.industryPending;
      if (d.open) this.draw(campaign);
    });
  }
  open() {
    if (!this.report || this.isOpen) return;
    document.exitPointerLock();
    this.panel.showModal();
    this.draw();
  }
  private draw(campaign = this.s.campaign) {
    const r = this.report;
    if (!r) return;
    const d = this.panel,
      c = contract(r.step, r.classic),
      { tech } = this.s;
    d.querySelector("#journal")!.textContent = t(this.history ? "industry.contract" : "operator.journal");
    d.querySelector<HTMLElement>("footer")!.hidden = this.history;
    d.querySelector<HTMLButtonElement>("#metrics")!.hidden = this.history;
    if (this.history) {
      this.showingStats = false;
      d.querySelector("h2")!.textContent = t("operator.journal");
      d.querySelector("article")!.innerHTML = journalPage(this.journal);
      return;
    }
    const ready = unlocked(r.step, campaign.phase, campaign.completed, !!tech.sandbox);
    const btn = d.querySelector<HTMLButtonElement>("#order")!;
    const mandatory = !tech.sandbox && r.step < projects.length;
    btn.disabled = mandatory || (!ready && !r.active);
    btn.textContent =
      mandatory && ready
        ? t("industry.required")
        : r.active
          ? t("industry.pause")
          : ready
            ? t("industry.start")
            : r.step >= projects.length
              ? t("industry.finish")
              : t("industry.phase") + c.phase;
    d.querySelector("#metrics")!.textContent = this.showingStats ? t("industry.contract") : t("industry.stats");
    d.querySelector("h2")!.textContent =
      `${String(r.step + 1).padStart(2, "0")}　${r.step < projects.length ? t(c.name) : t("industry.research", { n: r.step - projects.length + 1 })}${r.active ? "　● LIVE" : ""}`;
    d.querySelector("article")!.innerHTML = this.showingStats ? stats(r, this.s.machines.footprints()) : order(r);
    const pct = (n: number) => `${(bonus(n) * 100).toFixed(1)}%`;
    d.querySelector("footer span")!.textContent =
      t("industry.speed") +
      "　+" +
      pct(r.step) +
      " → +" +
      pct(r.step + 1) +
      (!mandatory && r.active && !r.certified ? t("industry.warning") : "");
  }
}
