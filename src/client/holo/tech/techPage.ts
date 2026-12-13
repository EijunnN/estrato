import { production } from "../../../shared/codex/sources";
import { ITEMS } from "../../../shared/data/items";
import { TECH_BY_ID, techAvailable, techDone, techNeeds, techUnlocks } from "../../../shared/data/tech";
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
  hint: "CLIC elegir nodo · INVESTIGAR fija la investigación de la sala · entrega en un Nexo (E) · K cerrar",
  draw(c) {
    const { ui, tech } = c;
    label(ui, `ÁRBOL TECNOLÓGICO · ${doneLine(tech).toUpperCase()}`, 36, 110);
    if (tech.sandbox)
      ui.text("MODO LIBRE · TODO DESBLOQUEADO", 632, 110, { size: 13, bold: true, color: C.ok, align: "right" });
    drawTree(ui, tech, c.sel.tech, c.time);
    detail(c);
  },
  pointer(_, p) {
    return { redraw: results.wheel(p) };
  },
  click(id, c) {
    results.click(id);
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
  ui.text(t.name.toUpperCase(), x, 118, { size: 22, bold: true, maxW: 322 });
  const state = { done: "COMPLETADA", active: "INVESTIGACIÓN ACTIVA", available: "DISPONIBLE", locked: "BLOQUEADA" }[
    mark
  ];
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
  label(ui, t.milestone ? "HITO" : `DESBLOQUEA · ${outputs.length}`, x, 250);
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
  if (t.id === "orbit") {
    label(ui, "CONTRATO ORBITAL · FASE 8", 656, 404);
    ui.wrap(
      done
        ? "Pulsa O junto a un poste para construir el puerto."
        : "Completa la fase 7 y acepta el contrato en el Nexo.",
      656,
      448,
      560,
      26,
      { size: 18 },
    );
    return;
  }
  if (t.id === "gravity") {
    label(ui, "CONTRATO ORBITAL · FASE 7", 656, 404);
    ui.wrap(
      done
        ? "Fabrica el sintetizador gravitónico y la forja de campos en Producción. Los anclajes sostienen cimientos, conductos y bases flotantes."
        : "Completa Revolución energética y elige INICIAR FASE 7 en el Nexo.",
      656,
      448,
      560,
      26,
      { size: 18 },
    );
    return;
  }
  if (t.id === "energy") {
    label(ui, "CONTRATO ORBITAL · FASE 6", 656, 404);
    ui.wrap(
      done
        ? "Fabrica centrales en Energía. Selecciona las celdas y las cápsulas en el ensamblador. Conecta agua por tubería."
        : "Completa El umbral cuántico y elige INICIAR FASE 6 en el Nexo.",
      656,
      448,
      560,
      26,
      { size: 18 },
    );
    return;
  }
  if (t.id === "physics") {
    label(ui, "CONTRATO ORBITAL · FASE 5", 656, 404);
    ui.wrap(
      done
        ? "Fabrica un extractor profundo y un destilador en Extracción. Busca la torre de refrigeración en Energía."
        : "Completa el lanzamiento de la Fase 4 y selecciona INICIAR FASE 5 en el Nexo. La colonia comparte los planos.",
      656,
      448,
      560,
      26,
      { size: 18 },
    );
    return;
  }
  label(ui, "MATERIALES · SE ENTREGAN EN UN NEXO", 656, 404);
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
  ui.text(req ? `Requiere: ${req}` : "Sin requisitos previos", 656, 568, { size: 14, color: C.dim });
  const mark = techMark(tech, t.id);
  const text = { done: "COMPLETADA", active: "INVESTIGACIÓN ACTIVA", available: "INVESTIGAR", locked: "BLOQUEADA" }[
    mark
  ];
  ui.button("research", text, 656, 594, 588, 56, mark === "available", mark === "done" ? C.ok : C.cyan);
}
