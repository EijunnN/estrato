import { ITEMS, type ItemId } from "../../../shared/data/items";
import type { Inventory, PlayerInfo } from "../../../shared/net/protocol";
import type { InteractPrompt } from "../../systems/Interaction";
import type { MiningTarget } from "../../systems/MiningSystem";

/** Hotbar icon of each item that is not ore-like (machine kits all show a kit). */
const SHAPES: Partial<Record<ItemId, string>> = {
  cable: "reel",
  belt: "belt",
  pipe: "pipe",
  branches: "sticks",
  logs: "logs",
  ferrite_ingot: "ingot",
  copper_ingot: "ingot",
  steel_beam: "ingot",
  circuit: "ingot",
  titanium_ingot: "ingot",
  respirator: "mask",
};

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
  private hotbar = $("#hotbar");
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
  private lastInv = "";
  debugVisible = false;

  show() {
    this.root.hidden = false;
  }

  /** Wrist menu open: hide the crosshair, hotbar and prompts (the hologram replaces them). */
  setHolo(open: boolean) {
    this.root.classList.toggle("holo", open);
  }

  setPaused(p: boolean) {
    this.pause.hidden = !p;
  }

  setPrompt(p: InteractPrompt | null) {
    const key = p ? p.key + p.label : "";
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.promptEl.classList.toggle("on", !!p);
    if (p) {
      this.promptKey.textContent = p.key;
      this.promptLabel.textContent = p.label;
    }
  }

  setUnderwater(on: boolean) {
    this.underwater.classList.toggle("on", on);
  }

  setStatus(text: string) {
    this.status.textContent = text;
    this.status.hidden = !text;
  }

  setTarget(t: MiningTarget | null) {
    const key = t?.key ?? "";
    if (key === this.lastTargetKey) return;
    this.lastTargetKey = key;
    this.target.classList.toggle("on", !!t);
    this.crosshair.classList.toggle("target", !!t);
    if (!t) return;
    this.targetName.textContent = t.name;
    this.targetAmount.textContent =
      t.status ?? (t.amount > 0 ? `${t.amount} / ${t.capacity}` : "Agotado — regenerando…");
    this.targetBar.style.transform = `scaleX(${t.amount / t.capacity})`;
  }

  setInventory(inv: Inventory) {
    const key = JSON.stringify(inv);
    if (key === this.lastInv) return;
    this.lastInv = key;
    const slots: string[] = [];
    const held = (Object.entries(inv) as [ItemId, number][]).filter(([, n]) => n > 0);
    for (let i = 0; i < 6; i++) {
      const entry = held[i];
      if (entry) {
        const def = ITEMS[entry[0]];
        const shape = def.kind === "machine" ? "kit" : (SHAPES[def.id] ?? "ore");
        const icon = `<span class="${shape}" style="--c:${def.color}"><i></i></span>`;
        slots.push(`<div class="slot full" title="${def.name}">${icon}<b>${entry[1]}</b></div>`);
      } else slots.push(`<div class="slot"></div>`);
    }
    this.hotbar.innerHTML = slots.join("");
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
      `<li><span class="dot" style="background:hsl(${p.hue} 90% 55%)"></span>${escapeHtml(p.name)}${you ? " <em>(tú)</em>" : ""}</li>`;
    this.playersEl.innerHTML = `<h3>Sala «${escapeHtml(room)}» · ${others.length + 1} jugador(es)</h3><ul>${row(self, true)}${others.map((o) => row(o)).join("")}</ul><p>Invita con: <code>${escapeHtml(location.origin)}/?room=${encodeURIComponent(room)}</code></p>`;
  }

  setDebug(d: DebugInfo | null) {
    this.debugEl.hidden = !d;
    if (!d) return;
    this.debugEl.textContent =
      `${d.fps.toFixed(0)} fps  ${d.ms.toFixed(1)} ms\n` +
      `draw calls ${d.calls}   tris ${(d.tris / 1000).toFixed(0)}k\n` +
      `res scale ${(d.res * 100).toFixed(0)}%   ping ${d.ping.toFixed(0)} ms\n` +
      `pos ${d.pos.x.toFixed(1)} ${d.pos.y.toFixed(1)} ${d.pos.z.toFixed(1)}   jugadores ${d.players}\n` +
      `chunks ${d.chunks}   en cola ${d.pending}`;
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
