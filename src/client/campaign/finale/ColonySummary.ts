import { onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { isBattery, networkStats } from "../../../shared/rules/network";
import { translateDom } from "../../i18n/dom";
import type { Session } from "../../session/Session";
import { guidance } from "../campaignText";

export function colonyMetrics(
  machines: MachineState[],
  counts: {
    structures: number;
    belts: number;
    pipes: number;
    rails: number;
    trains: number;
    tech: number;
    operators: number;
  },
) {
  // Storage discharge is available to consumers but is not generated power.
  const kw = networkStats(machines.filter((m) => !isBattery(m))).usedKW;
  return [
    [t("hud.msMachines"), machines.filter((m) => m.working && !m.standby).length],
    [t("hud.msStructures"), counts.structures],
    [t("hud.msPower"), kw >= 1000 ? `${+(kw / 1000).toFixed(2)} MW` : `${+kw.toFixed(1)} kW`],
    [t("hud.msBelts"), counts.belts],
    [t("hud.msPipes"), counts.pipes],
    [t("hud.msRails"), counts.rails],
    [t("hud.msDrones"), machines.filter((m) => m.type === "drone_port" && m.hasDrone).length],
    [t("hud.msTrains"), counts.trains],
    [t("hud.msTechs"), counts.tech],
    [t("hud.msOperators"), counts.operators],
  ] as const;
}
export class ColonySummary {
  readonly dialog = document.createElement("dialog");
  readonly banner = document.createElement("div");
  constructor(private readonly resume: () => void) {
    const d = this.dialog;
    d.id = "colony-summary";
    d.setAttribute("aria-labelledby", "colony-title");
    d.innerHTML = `<header data-t="operator.chapter"></header>
 <h1 id="colony-title"><span data-t="operator.orbital"></span> <strong data-t="operator.online"></strong></h1>
 <p></p><dl></dl><button type="button" data-t="hud.colonyKeep"></button>`;
    const close = () => {
      d.close();
      this.resume();
    };
    d.querySelector("button")!.onclick = close;
    d.onkeydown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    d.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    this.banner.id = "orbital-cue";
    this.banner.hidden = true;
    this.banner.innerHTML = `<span data-t="hud.colonyCue"></span><b></b>`;
    document.body.append(this.banner, d);
    translateDom(this.banner);
    translateDom(d);
    onLocale(() => this.dialog.open && this.redraw());
  }
  cue(text: string) {
    if (this.banner.hidden === !!text) this.banner.hidden = !text;
    const b = this.banner.querySelector("b")!;
    if (b.textContent !== text) b.textContent = text;
  }
  /** Paints the dialog's numbers and credit line; runs again when the language changes while it is open. */
  private redraw = () => {};
  show(s: Session, by: string, operators: number, replay: boolean) {
    const d = this.dialog;
    const paint = () => {
      const metrics = colonyMetrics([...s.machines.footprints()], {
        structures: s.structures.all.size,
        belts: s.belts.laid.size,
        pipes: s.pipes.laid.size,
        rails: s.railway.track.laid.size,
        trains: Array.from(s.railway.trains.marks()).length,
        tech: s.tech.unlocked.length,
        operators,
      });
      const credit = replay ? t("hud.colonyReplay") : t("hud.colonyLaunchedBy");
      d.querySelector("p")!.textContent = [t("hud.colonyLine", { credit, by }), guidance(s.campaign)]
        .filter(Boolean)
        .join(" · ");
      d.querySelector("dl")!.innerHTML = metrics
        .map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`)
        .join("");
    };
    this.redraw = paint;
    paint();
    s.menu.close();
    d.showModal();
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
