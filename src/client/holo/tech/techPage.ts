import { production } from "../../../shared/codex/sources";
import { ITEMS } from "../../../shared/data/items";
import { TECH_BY_ID, type TechId, techAvailable, techDone, techNeeds, techUnlocks } from "../../../shared/data/tech";
import { type MsgKey, t as tr } from "../../../shared/i18n/t";
import { itemLink } from "../codex/links";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "../pages/chrome";
import type { HoloContext, Page } from "../pages/context";
import { ScrollList } from "../pages/scroll/scrollList";
import { doneLine } from "./techText";
import { drawTree, nodeClick, techMark } from "./techTree";

/**
 * Tecnología (K): the room's research tree. Clicking a node shows what it
 * unlocks and its materials (delivered at a nexus); INVESTIGAR makes it the
 * active research for the whole room.
 */
const results = new ScrollList("unlocks", { x: 922, y: 266, w: 296, h: 120 });
export const techPage: Page = {
  get hint() {
    return tr("holoGuide.tHint");
  },
  draw(c) {
    const { ui, tech } = c;
    label(ui, tr("holoGuide.tTree", { done: doneLine(tech).toUpperCase() }), 36, 110);
    if (tech.sandbox) ui.text(tr("holoGuide.tFree"), 632, 110, { size: 13, bold: true, color: C.ok, align: "right" });
    drawTree(ui, tech, c.sel.tech, c.time, c.sel.allPlans);
    detail(c);
  },
  pointer(_, p) {
    return { redraw: results.wheel(p) };
  },
  click(id, c) {
    if (id === "catalog") c.sel.allPlans = !c.sel.allPlans;
    results.click(id);
    const picked = nodeClick(id);
    if (picked) c.sel.tech = picked;
    if (id === "research" && techAvailable(c.tech, c.sel.tech) && c.tech.active !== c.sel.tech)
      return { t: "research", tech: c.sel.tech };
    return null;
  },
};

/** The orbital contracts: [phase, text once researched, text while pending]. */
const CONTRACTS: Partial<Record<TechId, [number, MsgKey, MsgKey]>> = {
  orbit: [8, "holoGuide.tC8Done", "holoGuide.tC8Todo"],
  gravity: [7, "holoGuide.tC7Done", "holoGuide.tC7Todo"],
  energy: [6, "holoGuide.tC6Done", "holoGuide.tC6Todo"],
  physics: [5, "holoGuide.tC5Done", "holoGuide.tC5Todo"],
};

function detail(c: HoloContext) {
  const { ui, tech } = c;
  const t = TECH_BY_ID[c.sel.tech];
  const mark = techMark(tech, t.id);
  const unlocks = techUnlocks(t.id);
  drawPreviewFrame(
    ui,
    unlocks.length ? tr("holoGuide.tUnlocksN", { n: unlocks.length }) : tr("holoGuide.tMilestoneLow"),
  );
  const x = 922;
  ui.text(t.name.toUpperCase(), x, 118, { size: 22, bold: true, maxW: 322 });
  const state = tr(
    {
      done: "holoGuide.tDone",
      active: "holoGuide.tActive",
      available: "holoGuide.tAvail",
      locked: "holoGuide.tLocked",
    }[mark] as never,
  );
  ui.text(state, x, 143, {
    size: 13,
    bold: true,
    color: mark === "done" ? C.ok : mark === "locked" ? C.dim : C.cyan,
  });
  ui.wrap(t.description, x, 164, 322, 17, { size: 14, color: C.text });
  const outputs = [
    ...new Set([
      ...unlocks.map((r) => r.output),
      ...production.filter((p) => p.source.techId === t.id).map((p) => p.output),
    ]),
  ];
  const start = results.fit(t.id, outputs.length, 4);
  label(ui, t.milestone ? tr("holoGuide.tMilestone") : tr("holoGuide.tUnlocks", { n: outputs.length }), x, 250);
  if (t.milestone) ui.wrap(t.milestone, x, 280, 322, 21, { size: 15, color: C.amber });
  outputs.slice(start, start + 4).forEach((id, i) => {
    const ry = 266 + i * 30;
    itemLink(ui, id, x, ry, 296, 29);
    ui.itemIcon(id, x, ry, 26);
    ui.text(ITEMS[id].name, x + 36, ry + 14, { size: 16, maxW: 224, color: mark === "done" ? C.ok : C.text });
  });
  results.draw(ui);
  needs(c);
}

/** Materials with how much of each the nexuses got, what it requires, and the button that starts it. */
function needs(c: HoloContext) {
  const { ui, tech } = c;
  const t = TECH_BY_ID[c.sel.tech];
  const done = techDone(tech, t.id);
  const contract = CONTRACTS[t.id];
  if (contract) {
    const [phase, doneText, todoText] = contract;
    label(ui, tr("holoGuide.tContract", { n: phase }), 656, 404);
    ui.wrap(tr((done ? doneText : todoText) as never), 656, 448, 560, 26, { size: 18 });
    return;
  }
  label(ui, tr("holoGuide.tMaterials"), 656, 404);
  const list = techNeeds(tech, t.id);
  const step = list.length > 3 ? 32 : 40; // four materials still clear the requirements line
  list.forEach(([item, need, got], i) => {
    const ry = 432 + i * step;
    const have = done ? need : got;
    itemLink(ui, item, 656, ry - 2, 588, 29, 228);
    ui.itemIcon(item, 656, ry - 2, 28);
    ui.text(ITEMS[item].name, 696, ry + 12, { size: 16, maxW: 176 });
    ui.bar(900, ry + 6, 220, 12, have / need, have >= need ? C.ok : C.cyan);
    ui.text(`${have} / ${need}`, 1244, ry + 12, {
      size: 16,
      bold: true,
      align: "right",
      color: have >= need ? C.ok : C.text,
    });
  });
  const req = t.requires.map((r) => `${TECH_BY_ID[r].name} ${techDone(tech, r) ? "✓" : "✗"}`).join(" · ");
  ui.text(req ? tr("holoGuide.tRequires", { list: req }) : tr("holoGuide.tNoReq"), 656, 568, {
    size: 14,
    color: C.dim,
  });
  const mark = techMark(tech, t.id);
  const text = tr(
    {
      done: "holoGuide.tDone",
      active: "holoGuide.tActive",
      available: "holoGuide.tResearch",
      locked: "holoGuide.tLocked",
    }[mark] as never,
  );
  ui.button("research", text, 656, 594, 588, 56, mark === "available", mark === "done" ? C.ok : C.cyan);
}
