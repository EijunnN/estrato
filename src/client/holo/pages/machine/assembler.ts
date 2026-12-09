import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { ASSEMBLING, assembleRecipe } from "../../../../shared/data/production/assembling";
import type { MachineState } from "../../../../shared/net/protocol";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { powerBlock, units } from "./common";

const PICK_FIRST = "Elige qué fabrica: luego llévale sus dos ingredientes por las bocas A y B (a mano o con cintas).";

/**
 * Assembler, left column: the recipe picker, both ingredients (each with its
 * fill and a button to load it from the inventory), the cycle under way, what
 * it made (with a button to collect it) and its power network.
 */
export function assemblerPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.assembler.capacity;
  const r = assembleRecipe(m.recipe);
  label(ui, "RECETA", 36, 240);
  ASSEMBLING.forEach((option, i) => {
    const x = 36 + i * 306;
    const active = option.id === r?.id;
    const out = ITEMS[option.output];
    if (active) {
      // The recipe in use: lit in its part's color (picking it again changes nothing).
      ui.fill(x, 252, 290, 42, `${out.color}40`);
      ui.stroke(x, 252, 290, 42, out.color, 2);
      ui.text(`● ${out.name.toUpperCase()}`, x + 145, 274, { size: 20, bold: true, align: "center" });
    } else ui.button(`op:recipe:${option.id}`, out.name.toUpperCase(), x, 252, 290, 42, true, out.color);
    const uses = option.inputs.map((n) => `${n.count} ${ITEMS[n.item].short}`).join(" + ");
    ui.text(`${uses} → ${option.outCount} · ${option.seconds} s`, x, 314, { size: 13, color: C.dim });
  });
  if (!r) {
    ui.wrap(PICK_FIRST, 36, 360, 596, 24, { size: 17, color: C.amber });
    powerBlock(c, m, net, 552);
    return;
  }
  r.inputs.forEach((need, i) => {
    ingredient(c, m, need.item, need.count, i === 0 ? "A" : "B", 344 + i * 62);
  });
  const rate = m.working ? Math.round((60 / r.seconds) * r.outCount * coverage(net)) : 0;
  ui.text(`Ensamblando: ${rate} ${ITEMS[r.output].short.toLowerCase()}/min`, 36, 474, { size: 16, color: C.dim });
  ui.bar(36, 484, 596, 8, m.progress, m.working ? C.ok : C.dim);
  const made = units(m.output);
  label(ui, `SALIDA · ${ITEMS[r.output].name.toUpperCase()}`, 36, 514);
  ui.text(`${made} / ${cap}`, 476, 514, { size: 16, bold: true, align: "right" });
  ui.bar(36, 524, 440, 16, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  ui.button("op:take", made > 0 ? `RECOGER ×${made}` : "VACÍA", 492, 506, 140, 38, made > 0, C.ok);
  powerBlock(c, m, net, 566);
}

/** One ingredient: its name and fill, and a button to load it from the inventory. */
function ingredient(c: HoloContext, m: MachineState, item: ItemId, per: number, mouth: string, y: number) {
  const { ui } = c;
  const cap = MACHINES.assembler.capacity;
  const n = m.input[item] ?? 0;
  label(ui, `${mouth} · ${ITEMS[item].name.toUpperCase()} ×${per}`, 36, y);
  ui.text(`${n} / ${cap}`, 476, y, { size: 16, bold: true, align: "right", color: n < per ? C.amber : C.text });
  ui.bar(36, y + 10, 440, 16, n / cap, ITEMS[item].color);
  const have = c.inventory[item] ?? 0;
  ui.button(`op:load:${item}`, `CARGAR (${have})`, 492, y - 8, 140, 38, have > 0 && n < cap, ITEMS[item].color);
}
