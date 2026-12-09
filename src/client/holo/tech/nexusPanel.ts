import { ITEMS } from "../../../shared/data/items";
import { TECH_BY_ID, type TechState, techFraction, techNeeds } from "../../../shared/data/tech";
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
 * Nexus: the active research with a bar per material (what it got, what the
 * player carries) and a button to hand each one over, or everything at once;
 * the tree is a click away. Belts into its two mouths deliver on their own.
 */
export function nexusPanel(c: HoloContext) {
  const { ui, tech } = c;
  label(ui, `INVESTIGACIÓN DE LA SALA · ${doneLine(tech).toUpperCase()}`, 36, 250);
  if (tech.sandbox || !tech.active) {
    const text = tech.sandbox
      ? "Sala en modo libre: todas las recetas están desbloqueadas, no hace falta investigar."
      : "Ninguna investigación en marcha. Elige una en el árbol de tecnologías y entrega aquí sus materiales.";
    ui.wrap(text, 36, 292, 596, 24, { size: 17, color: tech.sandbox ? C.ok : C.amber });
    ui.button("tree", "ÁRBOL DE TECNOLOGÍAS · K", 36, 372, 596, 52, true, C.cyan);
    return;
  }
  const share = techFraction(tech, tech.active);
  ui.text(TECH_BY_ID[tech.active].name.toUpperCase(), 36, 284, { size: 21, bold: true });
  ui.text(pct(share), 632, 284, { size: 21, bold: true, align: "right", color: C.ok });
  ui.bar(36, 298, 596, 10, share, C.ok);
  let any = false;
  techNeeds(tech, tech.active).forEach(([item, need, got], i) => {
    const y = 326 + i * 56;
    const have = c.inventory[item] ?? 0;
    const lacking = need - got;
    any ||= lacking > 0 && have > 0;
    ui.itemIcon(item, 36, y + 2, 28);
    ui.text(ITEMS[item].name, 74, y + 12, { size: 16 });
    ui.text(`llevas ${have}`, 74, y + 32, { size: 13, color: have > 0 ? C.dim : C.bad });
    ui.bar(250, y + 8, 150, 10, got / need, got >= need ? C.ok : C.cyan);
    ui.text(`${got} / ${need}`, 400, y + 34, {
      size: 14,
      bold: true,
      align: "right",
      color: got >= need ? C.ok : C.text,
    });
    const give = Math.min(have, lacking);
    const text = lacking <= 0 ? "COMPLETO" : give > 0 ? `ENTREGAR ${give}` : "NO LLEVAS";
    ui.button(`op:contribute:${item}`, text, 420, y + 2, 212, 40, give > 0, C.ok);
  });
  ui.button("op:contribute", "ENTREGAR TODO LO QUE TENGO", 36, 500, 596, 50, any, C.ok);
  ui.button("tree", "ÁRBOL DE TECNOLOGÍAS · K", 36, 562, 596, 44, true, C.cyan);
  ui.wrap("También por cinta: lo que aún falte entra solo por sus dos bocas.", 36, 630, 596, 20, {
    size: 14,
    color: C.dim,
  });
}
