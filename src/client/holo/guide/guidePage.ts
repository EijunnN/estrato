import type { TechState } from "../../../shared/data/tech";

import { type MsgKey, t } from "../../../shared/i18n/t";
import { needs } from "../engineering/guide";
import { questions } from "../engineering/topics";
import { C } from "../HoloUI";
import type { HoloContext, Page } from "../pages/context";
import { ANIM, drawGuideAnim } from "./guideAnim";
import { GUIDES, type Guide } from "./guides";

const SEEN_KEY = "estrato.guides.seen";
/** Guides already read on this browser (a guide unlocked by research shows NUEVA until then). */
const seen = new Set<number>(loadSeen());

function loadSeen(): number[] {
  try {
    const raw: unknown = JSON.parse(globalThis.localStorage?.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((n): n is number => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function markSeen(i: number) {
  if (seen.has(i)) return;
  seen.add(i);
  try {
    globalThis.localStorage?.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    // Private mode or no storage: it is only a hint.
  }
}

/** NUEVA: its technology is researched in this room and it has not been read yet. */
export const isNew = (i: number, g: Guide, tech: TechState) =>
  !!g.tech && !tech.sandbox && tech.unlocked.includes(g.tech) && !seen.has(i);

/** Step the open guide by `d` (wraps around). */
export function stepGuide(c: Pick<HoloContext, "sel">, d: number) {
  if (c.sel.need !== undefined) {
    c.sel.need = (c.sel.need + d + questions.length) % questions.length;
    return;
  }
  c.sel.guide = (((c.sel.guide + d) % GUIDES.length) + GUIDES.length) % GUIDES.length;
}

const ROW = 44;
const CARD = "rgba(4,18,29,0.98)";

function card({ ui }: HoloContext, x: number, y: number, w: number, h: number) {
  ui.fill(x, y, w, h, CARD);
  ui.stroke(x, y, w, h, "rgba(79,224,255,0.22)", 1);
}
const POINTS: Array<[keyof Pick<Guide, "what" | "how" | "why">, MsgKey, string]> = [
  ["what", "holoGuide.gWhat", C.cyan],
  ["how", "holoGuide.gHow", C.amber],
  ["why", "holoGuide.gWhy", C.ok],
];

/**
 * GUÍA (G): eleven tactical guides, Tips & Tricks style. The list on the left (phase / system tag, NUEVA once its
 * technology is researched); on the right an animated schematic redrawn every frame and three short points.
 */
export const guidePage: Page = {
  get hint() {
    return t("holoGuide.gHint");
  },
  draw(c) {
    const { ui, sel, tech } = c;
    if (sel.need !== undefined) return needs(c, sel.need);
    sel.guide = Math.min(Math.max(0, sel.guide), GUIDES.length - 1);
    // Solid cards behind the list and the three points: the text stays readable whatever the world shows behind.
    ui.button("lookup", t("holoGuide.gLookup"), 24, 614, 202, 42, true, C.cyan, 12);
    ui.button("need:0", t("engineering.backQuestions"), 234, 614, 174, 42, true, C.amber, 14);
    card(c, 22, 90, 386, 122 + GUIDES.length * ROW - 90 + 4);
    card(c, ANIM.x - 12, ANIM.y + ANIM.h + 8, ANIM.w + 24, 3 * 56 + 6);
    ui.text(t("holoGuide.gList"), 36, 108, { size: 13, bold: true, color: C.dim });
    GUIDES.forEach((g, i) => {
      const y = 122 + i * ROW;
      const active = i === sel.guide;
      const hot = ui.region(`guide:${i}`, 30, y, 370, ROW - 4);
      ui.fill(
        30,
        y,
        370,
        ROW - 4,
        active ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)",
      );
      if (active) ui.fill(30, y, 4, ROW - 4, C.cyan);
      ui.text(String(i + 1).padStart(2, "0"), 46, y + 21, { size: 15, bold: true, color: active ? C.cyan : C.dim });
      ui.text(g.title, 80, y + 15, { size: 15, bold: true, color: active ? C.text : "rgba(220,248,255,0.8)" });
      ui.text(g.tag, 80, y + 30, { size: 11, color: C.dim });
      if (!isNew(i, g, tech)) return;
      ui.fill(334, y + 12, 58, 20, C.amber);
      ui.text(t("holoGuide.gNew"), 363, y + 23, { size: 11, bold: true, align: "center", color: "#1b0d03" });
    });
    const g = GUIDES[sel.guide]!;
    markSeen(sel.guide);
    ui.text(g.title.toUpperCase(), ANIM.x, 112, { size: 24, bold: true });
    ui.text(g.tag, ANIM.x + ANIM.w, 112, { size: 13, bold: true, align: "right", color: C.amber });
    drawGuideAnim(ui.ctx, g.anim, c.time, ui.icons);
    ui.brackets(ANIM.x, ANIM.y, ANIM.w, ANIM.h, C.cyan, 18, 2);
    POINTS.forEach(([field, name, color], i) => {
      const y = ANIM.y + ANIM.h + 22 + i * 56;
      ui.text(t(name as never), ANIM.x, y + 8, { size: 12, bold: true, color });
      ui.wrap(g[field], ANIM.x + 150, y + 8, ANIM.w - 150, 20, { size: 15 });
    });
  },
  click(id, c) {
    if (id === "manual" || id.startsWith("guide:")) delete c.sel.need;
    if (id.startsWith("guide:")) c.sel.guide = Number(id.slice(6));
    if (id.startsWith("need:")) c.sel.need = Number(id.slice(5));
    if (id.startsWith("source:")) c.sel.source = Number(id.slice(7));
    return null;
  },
  /** The schematic moves: redraw every frame; the wheel steps through the guides. */
  pointer(c, p) {
    if (p.wheel) stepGuide(c, Math.sign(p.wheel));
    return { redraw: true };
  },
};
