import { getLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import type { PlayerInfo } from "../../../shared/net/protocol";
import type { InteractPrompt } from "../../systems/Interaction";
import type { MiningTarget } from "../../systems/MiningSystem";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

export interface DebugInfo {
  fps: number;
  ms: number;
  calls: number;
  tris: number;
  res: number;
  ping: number;
  pos: { x: number; y: number; z: number };
  players: number;
  chunks: number;
  pending: number;
}

/** DOM overlay. Only touches the DOM when values actually change. */
export class HUD {
  private root = $("#hud");
  private crosshair = $("#crosshair");
  private target = $("#target");
  private targetName = $("#target-name");
  private targetBar = $<HTMLDivElement>("#target-bar > i");
  private targetAmount = $("#target-amount");
  private toasts = $("#toasts");
  private playersEl = $("#players");
  private debugEl = $("#debug");
  private pause = $("#pause");
  private status = $("#status");
  private promptEl = $("#prompt");
  private promptLabel = $("#prompt-label");
  private promptKey = $("#prompt-key");
  private underwater = $("#underwater");
  private lastPrompt = "";
  private lastTargetKey = "";
  debugVisible = false;

  show() {
    this.root.hidden = false;
  }

  /** Wrist menu open: hide the crosshair, the bottom panels and prompts (the hologram replaces them). */
  setHolo(open: boolean) {
    this.root.classList.toggle("holo", open);
  }

  setPaused(p: boolean) {
    this.pause.hidden = !p;
  }

  setPrompt(p: InteractPrompt | null) {
    if (p?.progress !== undefined) this.promptEl.style.setProperty("--charge", String(p.progress));
    this.promptEl.classList.toggle("recovering", p?.progress !== undefined);
    const key = p ? p.key + p.label + (p.subtitle ?? "") : "";
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.promptEl.classList.toggle("on", !!p);
    if (p) {
      this.promptKey.textContent = p.key;
      this.promptLabel.textContent = p.label;
      this.promptLabel.dataset.role = p.subtitle ?? "";
    }
  }

  /** A build or laying mode runs: the crosshair turns into cyan build brackets (you can't miss that you are in one). */
  setPlacing(active: boolean) {
    this.crosshair.classList.toggle("placing", active);
  }

  setUnderwater(on: boolean) {
    this.underwater.classList.toggle("on", on);
  }

  /** A notice at the top (empty: none), with an optional button (`action`: its label and what it does). */
  setStatus(text: string, action?: { label: string; run: () => void }) {
    this.status.textContent = text;
    this.status.hidden = !text;
    if (!action) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", action.run);
    this.status.append(" ", button);
  }

  setTarget(mine: MiningTarget | null) {
    const key = mine ? `${mine.key}|${getLocale()}` : "";
    if (key === this.lastTargetKey) return;
    this.lastTargetKey = key;
    this.target.classList.toggle("on", !!mine);
    this.crosshair.classList.toggle("target", !!mine);
    if (!mine) return;
    this.targetName.textContent = mine.name;
    this.targetAmount.textContent =
      mine.status ?? (mine.amount > 0 ? `${mine.amount} / ${mine.capacity}` : t("hud.depleted"));
    this.targetBar.style.transform = `scaleX(${mine.amount / mine.capacity})`;
  }

  toast(text: string, color = "#fff") {
    const el = document.createElement("div");
    el.className = "toast";
    el.style.setProperty("--c", color);
    el.textContent = text;
    this.toasts.prepend(el);
    setTimeout(() => el.classList.add("out"), 1400);
    setTimeout(() => el.remove(), 1900);
    while (this.toasts.children.length > 5) this.toasts.lastElementChild?.remove();
  }

  setPlayers(self: PlayerInfo, others: PlayerInfo[], show: boolean, room: string) {
    this.playersEl.hidden = !show;
    if (!show) return;
    const row = (p: PlayerInfo, you = false) =>
      `<li><span class="dot" style="background:hsl(${p.hue} 90% 55%)"></span>${escapeHtml(p.name)}${you ? ` <em>${t("hud.you")}</em>` : ""}</li>`;
    this.playersEl.innerHTML = `<h3>${t("hud.playersHead", { room: escapeHtml(room), n: others.length + 1 })}</h3><ul>${row(self, true)}${others.map((o) => row(o)).join("")}</ul><p>${t("hud.invite")} <code>${escapeHtml(location.origin)}/?room=${encodeURIComponent(room)}</code></p>`;
  }

  setDebug(d: DebugInfo | null) {
    this.debugEl.hidden = !d;
    if (!d) return;
    this.debugEl.textContent =
      `${d.fps.toFixed(0)} fps  ${d.ms.toFixed(1)} ms\n` +
      `draw calls ${d.calls}   tris ${(d.tris / 1000).toFixed(0)}k\n` +
      `res scale ${(d.res * 100).toFixed(0)}%   ping ${d.ping.toFixed(0)} ms\n` +
      `pos ${d.pos.x.toFixed(1)} ${d.pos.y.toFixed(1)} ${d.pos.z.toFixed(1)}   ${t("hud.dbgPlayers", { n: d.players })}\n` +
      `chunks ${d.chunks}   ${t("hud.dbgQueue", { n: d.pending })}`;
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
