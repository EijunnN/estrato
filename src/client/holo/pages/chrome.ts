import type { RecipeCategory } from "../../../shared/data/recipes";
import { t } from "../../../shared/i18n/t";
import { dayClock, sunHeight } from "../../../shared/world/dayCycle";
import { C, H, type HoloUI, W } from "../HoloUI";
import type { PlainKey } from "../pageTypes";
import type { HoloContext, PageId } from "./context";

const TABS: Array<[PageId, PlainKey]> = [
  ["craft", "holo.tabCraft"],
  ["inventory", "holo.tabInventory"],
  ["gear", "holo.tabGear"],
  ["map", "holo.tabMap"],
  ["tech", "holo.tabTech"],
  ["guide", "holo.tabGuide"],
  ["blueprints", "holo.tabBlueprints"],
  ["machine", "holo.tabMachine"],
];

/** Area shared by every page for the 3D hologram (HoloPreview is placed over it). */
export const PREVIEW = { x: 652, y: 104, w: 250, h: 280 };

/** The frame around every page: header with tabs and clock, footer with hints and the last message. */
export function drawChrome(c: HoloContext, message: { text: string; color: string } | null, hint?: string) {
  const { ui } = c;
  ui.fill(0, 0, W, H, "rgba(3,22,34,0.3)");
  ui.brackets(10, 10, W - 20, H - 20, C.cyan, 28, 3);
  for (let y = 120; y < H - 60; y += 24) ui.fill(16, y, y % 96 === 0 ? 10 : 5, 1.5, C.dim);
  ui.text("R·I·G", 38, 50, { size: 34, bold: true, color: C.cyan });
  ui.text(t("holo.fieldTerminal"), 140, 42, { size: 13, color: C.dim });
  ui.text(t("holo.operator", { name: c.player.name.toUpperCase() }), 140, 60, {
    size: 13,
    maxW: 164,
    color: `hsl(${c.player.hue} 90% 66%)`,
  });
  const tabs = TABS.filter(([id]) => id !== "machine" || c.sel.machine !== null);
  const n = tabs.length;
  const tw = Math.floor((W - 316 - 136) / n) - 6;
  tabs.forEach(([id, label], i) => {
    const x = 316 + i * (tw + 6);
    const active = c.sel.page === id;
    const hot = ui.region(`tab:${id}`, x, 24, tw, 48);
    ui.fill(x, 24, tw, 48, active ? "rgba(79,224,255,0.22)" : hot ? "rgba(79,224,255,0.12)" : "rgba(79,224,255,0.04)");
    if (active) ui.fill(x, 68, tw, 4, C.cyan);
    const size = n > 7 ? 13 : 14;
    ui.text(id === "machine" && (c.sel.machine ?? 0) < 0 ? t("holo.tabRover") : t(label), x + tw / 2, 48, {
      size,
      bold: true,
      align: "center",
      maxW: tw - 6,
      color: active ? C.text : C.dim,
    });
  });
  const up = sunHeight(c.day) > 0; // the room's hour, with the sun or the moon
  ui.text(`${up ? "☀" : "☾"} ${dayClock(c.day)}`, W - 40, 42, {
    size: 24,
    bold: true,
    align: "right",
    color: up ? C.text : "#b9b6ff",
  });
  ui.text(t("holo.closeKey"), W - 40, 64, { size: 13, align: "right", color: C.dim });
  ui.fill(30, 86, W - 60, 1.5, C.faint);
  ui.fill(30, H - 50, W - 60, 1.5, C.faint);
  const help = hint ?? t("holo.defaultHint");
  ui.text(help, 38, H - 28, { size: 14, color: C.dim });
  if (message) ui.text(message.text, W - 40, H - 28, { size: 16, bold: true, align: "right", color: message.color });
}

/** Tab clicks: returns the page to switch to. */
export function tabClick(id: string): PageId | null {
  return id.startsWith("tab:") ? (id.slice(4) as PageId) : null;
}

/** Section label with a short rule. */
export function label(ui: HoloUI, text: string, x: number, y: number) {
  ui.text(text, x, y, { size: 13, bold: true, color: C.dim });
  ui.fill(x, y + 12, 40, 2, C.cyan);
}

/** Brackets, floor grid and caption around the hologram area. */
export function drawPreviewFrame(ui: HoloUI, caption: string) {
  const { x, y, w, h } = PREVIEW;
  ui.fill(x, y, w, h, "rgba(79,224,255,0.05)");
  ui.brackets(x, y, w, h, C.cyan, 18, 2);
  for (let i = 1; i < 5; i++) ui.fill(x + 12, y + (h * i) / 5, w - 24, 1, "rgba(79,224,255,0.08)");
  ui.text(t("holo.holoView"), x + 12, y + 16, { size: 12, color: C.dim });
  ui.text(caption, x + w - 12, y + h - 16, { size: 12, align: "right", color: C.dim });
}

/** Little line icons for the categories. */
export function glyph(ui: HoloUI, cat: RecipeCategory, x: number, y: number, color: string) {
  const g = ui.ctx;
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.beginPath();
  if (cat === "extraction") {
    g.moveTo(x - 10, y - 12);
    g.lineTo(x + 10, y - 12);
    g.lineTo(x, y + 14);
    g.closePath();
    g.moveTo(x - 5, y - 2);
    g.lineTo(x + 5, y - 2);
  } else if (cat === "power") {
    g.moveTo(x + 4, y - 14);
    g.lineTo(x - 7, y + 2);
    g.lineTo(x + 2, y + 2);
    g.lineTo(x - 4, y + 14);
    g.lineTo(x + 8, y - 3);
    g.lineTo(x - 1, y - 3);
    g.closePath();
  } else if (cat === "logistics") {
    for (const dy of [-6, 6]) {
      g.moveTo(x - 12, y + dy);
      g.lineTo(x + 12, y + dy);
      g.lineTo(x + 6, y + dy - 5);
    }
  } else if (cat === "petro") {
    // A distillation column with its side draws.
    g.rect(x - 4, y - 14, 8, 28);
    for (const dy of [-8, 0, 8]) {
      g.moveTo(x + 4, y + dy);
      g.lineTo(x + 12, y + dy);
    }
    g.moveTo(x - 4, y + 10);
    g.lineTo(x - 12, y + 10);
  } else if (cat === "fluids") {
    // A drop.
    g.moveTo(x, y - 14);
    g.quadraticCurveTo(x + 12, y + 2, x, y + 13);
    g.quadraticCurveTo(x - 12, y + 2, x, y - 14);
  } else if (cat === "gear") {
    // A respirator: the mask, a filter on each side and the visor.
    g.moveTo(x - 9, y - 6);
    g.quadraticCurveTo(x, y - 16, x + 9, y - 6);
    g.lineTo(x + 6, y + 10);
    g.quadraticCurveTo(x, y + 14, x - 6, y + 10);
    g.closePath();
    g.moveTo(x - 9, y + 6);
    g.arc(x - 12, y + 6, 3.5, 0, Math.PI * 2);
    g.moveTo(x + 15.5, y + 6);
    g.arc(x + 12, y + 6, 3.5, 0, Math.PI * 2);
    g.moveTo(x - 5, y - 4);
    g.lineTo(x + 5, y - 4);
  } else {
    g.rect(x - 12, y - 2, 11, 11);
    g.rect(x + 1, y - 2, 11, 11);
    g.rect(x - 6, y - 14, 11, 11);
  }
  g.stroke();
}
