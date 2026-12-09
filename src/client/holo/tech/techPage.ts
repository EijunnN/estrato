import { ITEMS } from "../../../shared/data/items";
import { MANUFACTURING } from "../../../shared/data/production/manufacturing";
import { REFINING } from "../../../shared/data/production/refining";
import { TECH_BY_ID, techAvailable, techDone, techNeeds, techUnlocks } from "../../../shared/data/tech";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "../pages/chrome";
import type { HoloContext, Page } from "../pages/context";
import { doneLine } from "./techText";
import { drawTree, nodeClick, techMark } from "./techTree";

/**
 * Tecnología (K): the room's research tree. Clicking a node shows what it
 * unlocks and its materials (delivered at a nexus); INVESTIGAR makes it the
 * active research for the whole room.
 */
export const techPage: Page = {
  hint: "CLIC elegir nodo · INVESTIGAR fija la investigación de la sala · entrega en un Nexo (E) · K cerrar",
  draw(c) {
    const { ui, tech } = c;
    label(ui, `ÁRBOL TECNOLÓGICO · ${doneLine(tech).toUpperCase()}`, 36, 110);
    if (tech.sandbox)
      ui.text("MODO LIBRE · TODO DESBLOQUEADO", 632, 110, { size: 13, bold: true, color: C.ok, align: "right" });
    drawTree(ui, tech, c.sel.tech, c.time);
    detail(c);
  },
  click(id, c) {
    const picked = nodeClick(id);
    if (picked) c.sel.tech = picked;
    if (id === "research" && techAvailable(c.tech, c.sel.tech) && c.tech.active !== c.sel.tech)
      return { t: "research", tech: c.sel.tech };
    return null;
  },
};

function detail(c: HoloContext) {
  const { ui, tech } = c;
  const t = TECH_BY_ID[c.sel.tech];
  const mark = techMark(tech, t.id);
  const unlocks = techUnlocks(t.id);
  drawPreviewFrame(
    ui,
    unlocks.length ? `desbloquea ${unlocks.length} plano${unlocks.length === 1 ? "" : "s"}` : "hito",
  );
  const x = 922;
  let y = ui.wrap(t.name.toUpperCase(), x, 122, 322, 26, { size: 22, bold: true });
  const state = { done: "COMPLETADA", active: "INVESTIGACIÓN ACTIVA", available: "DISPONIBLE", locked: "BLOQUEADA" }[
    mark
  ];
  ui.text(state, x, y + 2, {
    size: 13,
    bold: true,
    color: mark === "done" ? C.ok : mark === "locked" ? C.dim : C.cyan,
  });
  y = ui.wrap(t.description, x, y + 32, 322, 22, { size: 15, color: C.text });
  label(ui, t.milestone ? "HITO" : "DESBLOQUEA", x, y + 6);
  if (t.milestone) ui.wrap(t.milestone, x, y + 40, 322, 21, { size: 15, color: C.amber });
  const refined = [
    ...REFINING.filter((r) => r.tech === t.id).map((r) => ({ output: r.output, note: " · en refinería" })),
    ...MANUFACTURING.filter((r) => (r.tech ?? "manufacturing") === t.id).map((r) => ({
      output: r.output,
      note: " · en manufacturador",
    })),
  ];
  [...unlocks.map((r) => ({ output: r.output, note: "" })), ...refined].forEach((r, i) => {
    const ry = y + 30 + i * 34;
    ui.itemIcon(r.output, x, ry, 26);
    ui.text(ITEMS[r.output].name + r.note, x + 36, ry + 14, { size: 15, color: mark === "done" ? C.ok : C.text });
  });
  needs(c);
}

/** Materials with how much of each the nexuses got, what it requires, and the button that starts it. */
function needs(c: HoloContext) {
  const { ui, tech } = c;
  const t = TECH_BY_ID[c.sel.tech];
  const done = techDone(tech, t.id);
  label(ui, "MATERIALES · SE ENTREGAN EN UN NEXO", 656, 404);
  const list = techNeeds(tech, t.id);
  const step = list.length > 3 ? 32 : 40; // four materials still clear the requirements line
  list.forEach(([item, need, got], i) => {
    const ry = 432 + i * step;
    const have = done ? need : got;
    ui.itemIcon(item, 656, ry - 2, 28);
    ui.text(ITEMS[item].name, 696, ry + 12, { size: 16 });
    ui.bar(900, ry + 6, 220, 12, have / need, have >= need ? C.ok : C.cyan);
    ui.text(`${have} / ${need}`, 1244, ry + 12, {
      size: 16,
      bold: true,
      align: "right",
      color: have >= need ? C.ok : C.text,
    });
  });
  const req = t.requires.map((r) => `${TECH_BY_ID[r].name} ${techDone(tech, r) ? "✓" : "✗"}`).join(" · ");
  ui.text(req ? `Requiere: ${req}` : "Sin requisitos previos", 656, 568, { size: 14, color: C.dim });
  const mark = techMark(tech, t.id);
  const text = { done: "COMPLETADA", active: "INVESTIGACIÓN ACTIVA", available: "INVESTIGAR", locked: "BLOQUEADA" }[
    mark
  ];
  ui.button("research", text, 656, 594, 588, 56, mark === "available", mark === "done" ? C.ok : C.cyan);
}
