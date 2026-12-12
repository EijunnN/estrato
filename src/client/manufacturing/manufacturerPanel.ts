import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { MANUFACTURING, manufactureRecipe } from "../../shared/data/production/manufacturing";
import { TECH_BY_ID, techDone } from "../../shared/data/tech";
import type { MachineState } from "../../shared/net/protocol";
import type { NetworkStats } from "../../shared/rules/network";
import { altBadge, altOpen } from "../frontier/frontierState";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock, units } from "../holo/pages/machine/common";
import { rateLine } from "../holo/pages/tools/machineControls";
import { batchTag, batchTake, loadLabel } from "../holo/pages/tools/transferBatch";

const PICK_FIRST =
  "Elige qué fabrica: luego llévale sus tres ingredientes por las bocas A, B y C (a mano o con cintas). Estas piezas solo las monta una máquina.";
const MOUTHS = ["A", "B", "C"];

/**
 * Manufacturer, left column: the four recipes (the propulsion core locked until Energía Nuclear), its three
 * ingredients (each with its stock, what a cycle takes, and a button to load it), the rate and the cycle under way,
 * what it made (with a button to collect it) and its power network.
 */
export function manufacturerPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.manufacturer.capacity;
  const r = manufactureRecipe(m.recipe);
  label(ui, "RECETA", 36, 240);
  MANUFACTURING.forEach((option, i) => {
    const x = 36 + (i % 2) * 306;
    const y = 252 + Math.floor(i / 2) * 40;
    const out = ITEMS[option.output];
    const name = (option.alt ? option.name : out.name).toUpperCase();
    const had = altOpen(option.id, c.tech.sandbox);
    if (option.alt) altBadge(ui, x, y, 290, had);
    if (option.id === r?.id) {
      ui.fill(x, y, 290, 34, `${out.color}40`);
      ui.stroke(x, y, 290, 34, out.color, 2);
      ui.text(`● ${name}`, x + 145, y + 18, { size: 16, bold: true, align: "center", maxW: 270 });
      return;
    }
    const open = had && (!option.tech || techDone(c.tech, option.tech));
    const lock = had ? ` · ${TECH_BY_ID[option.tech ?? "nuclear"].name}` : "";
    ui.button(
      `op:recipe:${option.id}`,
      open ? name : `🔒 ${name}${lock}`,
      x,
      y,
      290,
      34,
      open,
      out.color,
      open ? 17 : 14,
    );
  });
  if (!r) {
    ui.wrap(PICK_FIRST, 36, 398, 596, 24, { size: 17, color: C.amber });
    powerBlock(c, m, net, 552);
    return;
  }
  const uses = r.inputs.map((n) => `${n.count} ${ITEMS[n.item].short}`).join(" + ");
  ui.text(`${uses} → ${r.outCount} ${ITEMS[r.output].short} · ${r.seconds} s`, 36, 380, { size: 15, color: C.dim });
  r.inputs.forEach((need, i) => {
    ingredient(c, m, need.item, need.count, MOUTHS[i] ?? "?", 406 + i * 40, perMin(r.seconds, need.count));
  });
  ui.text(rateLine(m, net) ?? "", 36, 528, { size: 14, color: C.dim });
  ui.bar(36, 536, 596, 6, m.progress, m.working ? C.ok : C.dim);
  const made = units(m.output);
  label(ui, `SALIDA · ${ITEMS[r.output].name.toUpperCase()} · ${perMin(r.seconds, r.outCount)}/min`, 36, 560);
  ui.text(`${made} / ${cap}`, 476, 560, { size: 16, bold: true, align: "right" });
  ui.bar(36, 570, 440, 14, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  ui.button("op:take", made > 0 ? `RECOGER ×${batchTake(made)}` : "VACÍA", 492, 552, 140, 36, made > 0, C.ok);
  powerBlock(c, m, net, 604);
}

/** Items a minute at full power, to one decimal when under ten. */
const perMin = (seconds: number, n: number) => {
  const v = (60 / seconds) * n;
  return v < 10 ? v.toFixed(1).replace(/\.0$/, "") : String(Math.round(v));
};

/** One ingredient: its stock and what a cycle takes, items a minute, and a button to load it from the inventory. */
function ingredient(
  c: HoloContext,
  m: MachineState,
  item: ItemId,
  per: number,
  mouth: string,
  y: number,
  rate: string,
) {
  const { ui } = c;
  const cap = MACHINES.manufacturer.capacity;
  const n = m.input[item] ?? 0;
  label(ui, `${mouth} · ${ITEMS[item].name.toUpperCase()} ×${per} · ${rate}/min`, 36, y);
  ui.text(`${n} / ${cap}`, 476, y, { size: 16, bold: true, align: "right", color: n < per ? C.amber : C.text });
  ui.bar(36, y + 10, 440, 14, n / cap, ITEMS[item].color);
  const have = c.inventory[item] ?? 0;
  const [text, size] = loadLabel(batchTag("load", m, item, c.inventory), have);
  ui.button(`op:load:${item}`, text, 492, y - 8, 140, 34, have > 0 && n < cap, ITEMS[item].color, size);
}
