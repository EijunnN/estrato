import { TECH_BY_ID, type TechState, techFraction, techNeeds } from "../../../shared/data/tech";
import { cargoPanel, chip } from "../../campaign/cargoPanel";
import { C } from "../HoloUI";
import { label } from "../pages/chrome";
import type { HoloContext } from "../pages/context";
import { doneLine, pct } from "./techText";

/** The headline of a nexus page: what the room researches. */
export function nexusStatus(s: TechState): [string, string] {
  if (s.sandbox) return ["MODO LIBRE · TODO DESBLOQUEADO", C.ok];
  if (!s.active) return ["SIN INVESTIGACIÓN · ELIGE UNA (K)", C.amber];
  return [`INVESTIGANDO · ${pct(techFraction(s, s.active))}`, C.ok];
}

/**
 * Nexus: the active research (a chip per material, ENTREGAR TODO, the tree) and below it the campaign's phase cargo
 * and launch (campaign/cargoPanel.ts). Belts into its two mouths deliver to both on their own.
 */
export function nexusPanel(c: HoloContext) {
  const { ui, tech } = c;
  label(ui, `INVESTIGACIÓN DE LA SALA · ${doneLine(tech).toUpperCase()}`, 36, 250);
  if (tech.sandbox || !tech.active) {
    const text = tech.sandbox
      ? "Sala en modo libre: todas las recetas están desbloqueadas."
      : "Ninguna investigación en marcha: elige una en el árbol y entrega aquí sus materiales.";
    ui.wrap(text, 36, 284, 380, 20, { size: 15, color: tech.sandbox ? C.ok : C.amber });
    ui.button("tree", "ÁRBOL · K", 436, 270, 196, 40, true, C.cyan);
    return cargoPanel(c, 350);
  }
  const share = techFraction(tech, tech.active);
  ui.text(TECH_BY_ID[tech.active].name.toUpperCase(), 36, 280, { size: 18, bold: true });
  ui.text(pct(share), 632, 280, { size: 18, bold: true, align: "right", color: C.ok });
  ui.bar(36, 292, 596, 6, share, C.ok);
  let any = false;
  techNeeds(tech, tech.active).forEach(([item, need, got], i) => {
    any ||= got < need && (c.inventory[item] ?? 0) > 0;
    chip(c, item, need, got, 36 + (i % 2) * 306, 306 + Math.floor(i / 2) * 38, `op:contribute:${item}`);
  });
  ui.button("op:contribute", "ENTREGAR TODO", 36, 386, 380, 36, any, C.ok);
  ui.button("tree", "ÁRBOL · K", 432, 386, 200, 36, true, C.cyan);
  cargoPanel(c, 446);
}
