import { onLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { bonus, contract, unlocked } from "../../shared/industry/contracts";

import type { Input } from "../core/Input";
import { translateDom } from "../i18n/dom";
import type { Session, Welcome } from "../session/Session";
import { order, stats } from "./readout";

export class IndustryPanel {
  private panel = document.createElement("dialog");
  private get report() {
    return this.s.industry;
  }
  private showingStats = false;
  get isOpen() {
    return this.panel.open;
  }
  constructor(
    private s: Session,
    input: Input,
    w: Welcome,
  ) {
    const d = this.panel;
    d.id = "industry";
    d.innerHTML = `<header><b>R·I·G　 /　 <span data-t="industry.title"></span></b><button id="metrics"></button><button id="leave">ESC ×</button></header>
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
    d.querySelector("#metrics")?.addEventListener("click", () => {
      this.showingStats = !this.showingStats;
      this.draw();
    });
    d.querySelector("#order")?.addEventListener("click", () => {
      const r = this.report;
      if (r) s.net.send({ t: "industry", active: !r.active, revision: r.revision });
    });
    s.industry = w.industry;
    s.net.on("industry", ({ report }) => {
      if (report.step > (this.report?.step ?? 0)) s.toast(t("industry.complete"), "#ffcd72");
      s.industry = report;
      if (d.open) this.draw();
    });
    let phase = s.campaign.phase;
    s.net.on("campaign", ({ campaign }) => {
      if (phase < 3 && campaign.phase >= 3) s.toast(t("industry.unlocked"), "#61ffed");
      phase = campaign.phase;
      if (d.open) this.draw();
    });
  }
  open() {
    if (!this.report || this.isOpen) return;
    document.exitPointerLock();
    this.panel.showModal();
    this.draw();
  }
  private draw() {
    const r = this.report;
    if (!r) return;
    const d = this.panel,
      c = contract(r.step),
      { campaign, tech } = this.s;
    const ready = unlocked(r.step, campaign.phase, campaign.completed, !!tech.sandbox);
    const btn = d.querySelector<HTMLButtonElement>("#order")!;
    btn.disabled = !ready && !r.active;
    btn.textContent = r.active
      ? t("industry.pause")
      : ready
        ? t("industry.start")
        : r.step >= 4
          ? t("industry.finish")
          : t("industry.phase") + c.phase;
    d.querySelector("#metrics")!.textContent = this.showingStats ? t("industry.contract") : t("industry.stats");
    d.querySelector("h2")!.textContent =
      `${String(r.step + 1).padStart(2, "0")}　${r.step < 5 ? t(c.name) : t("industry.research", { n: r.step - 4 })}${r.active ? "　● LIVE" : ""}`;
    d.querySelector("article")!.innerHTML = this.showingStats ? stats(r, this.s.machines.footprints()) : order(r);
    const pct = (n: number) => `${(bonus(n) * 100).toFixed(1)}%`;
    d.querySelector("footer span")!.textContent =
      t("industry.speed") +
      "　+" +
      pct(r.step) +
      " → +" +
      pct(r.step + 1) +
      (r.active && !r.certified ? t("industry.warning") : "");
  }
}
