import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { ASSEMBLING, type AssembleRecipe, assembleRecipe } from "../../../../shared/data/production/assembling";
import { techDone } from "../../../../shared/data/tech";
import { t } from "../../../../shared/i18n/t";
import type { MachineState } from "../../../../shared/net/protocol";
import type { NetworkStats } from "../../../../shared/rules/network";
import { altBadge, altOpen } from "../../../frontier/frontierState";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { rateLine } from "../tools/machineControls";
import { batchTag, batchTake, loadLabel } from "../tools/transferBatch";
import { powerBlock, units } from "./common";

/** Recipe buttons: up to four a row inside the left column (36..632, clear of VISTA HOLO at 646). */
const BTN_W = 144;
const BTN_STEP = 150;

/** What a recipe takes and gives: "2 Ling. Ferrita + 1 Ling. Cobre → 1 · 4 s". */
const usesLine = (o: AssembleRecipe) =>
  `${o.inputs.map((n) => `${n.count} ${ITEMS[n.item].short}`).join(" + ")} → ${o.outCount} · ${o.seconds} s`;

/**
 * Assembler, left column: the recipe picker, both ingredients (each with its
 * fill and a button to load it from the inventory), the cycle under way, what
 * it made (with a button to collect it) and its power network.
 */
export function assemblerPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES[m.type].capacity;
  const r = assembleRecipe(m.recipe);
  label(ui, t("holoMachine.recipe"), 36, 240);
  // Two rows of tall buttons as ever; with more recipes than that, the same band holds them in lower rows.
  const rows = Math.ceil(ASSEMBLING.length / 4);
  const [step, h, size] = rows > 2 ? [Math.floor(88 / rows), Math.floor(88 / rows) - 3, 12] : [42, 36, 15];
  ASSEMBLING.forEach((option, i) => {
    const x = 36 + (i % 4) * BTN_STEP;
    const y = 252 + Math.floor(i / 4) * step;
    const out = ITEMS[option.output];
    const name = (option.tech === "energy" ? out.short : (option.name ?? out.name)).toUpperCase();
    const open = (!option.tech || techDone(c.tech, option.tech)) && altOpen(option.id, c.tech.sandbox);
    if (option.id === r?.id) {
      // The recipe in use: lit in its part's color (picking it again changes nothing).
      ui.fill(x, y, BTN_W, h, `${out.color}40`);
      ui.stroke(x, y, BTN_W, h, out.color, 2);
      ui.text(`● ${name}`, x + BTN_W / 2, y + h / 2 + 1, { size, bold: true, align: "center", maxW: BTN_W - 12 });
    } else ui.button(`op:recipe:${option.id}`, open ? name : `🔒 ${name}`, x, y, BTN_W, h, open, out.color, size);
    if (option.alt) altBadge(ui, x, y, BTN_W, open);
  });
  if (r) ui.text(usesLine(r), 36, 346, { size: 15, color: C.dim });
  if (!r) {
    // Nothing picked yet: what each recipe takes, one line each, then the hint.
    const half = rows > 2 ? Math.ceil(ASSEMBLING.length / 2) : ASSEMBLING.length;
    ASSEMBLING.forEach((o, i) => {
      const name = `${o.alt ? "ALT · " : ""}${(o.name ?? ITEMS[o.output].name).toUpperCase()}`;
      const [x, y] = [36 + (i < half ? 0 : 304), 346 + (i % half) * 19];
      ui.text(`${name} · ${usesLine(o)}`, x, y, { size: rows > 2 ? 12 : 14, color: C.dim, maxW: rows > 2 ? 296 : 596 });
    });
    ui.wrap(t("holoMachine.pickFirst"), 36, 360 + half * 19, 596, 24, { size: 17, color: C.amber });
    powerBlock(c, m, net, 566);
    return;
  }
  r.inputs.forEach((need, i) => {
    ingredient(c, m, need.item, need.count, i === 0 ? "A" : "B", 376 + i * 56);
  });
  ui.text(rateLine(m, net) ?? "", 36, 482, { size: 15, color: C.dim });
  ui.bar(36, 492, 596, 8, m.progress, m.working ? C.ok : C.dim);
  const made = units(m.output);
  label(ui, t("holoMachine.outLabel", { name: ITEMS[r.output].name.toUpperCase() }), 36, 520);
  ui.text(`${made} / ${cap}`, 476, 520, { size: 16, bold: true, align: "right" });
  ui.bar(36, 530, 440, 16, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  ui.button(
    "op:take",
    made > 0 ? t("holoMachine.take", { n: batchTake(made) }) : t("holoMachine.emptyF"),
    492,
    512,
    140,
    38,
    made > 0,
    C.ok,
  );
  powerBlock(c, m, net, 572);
}

/** One ingredient: its name and fill, and a button to load it from the inventory. */
export function ingredient(c: HoloContext, m: MachineState, item: ItemId, per: number, mouth: string, y: number) {
  const { ui } = c;
  const cap = MACHINES[m.type].capacity;
  const n = m.input[item] ?? 0;
  label(ui, `${mouth} · ${ITEMS[item].name.toUpperCase()} ×${per}`, 36, y);
  ui.text(`${n} / ${cap}`, 476, y, { size: 16, bold: true, align: "right", color: n < per ? C.amber : C.text });
  ui.bar(36, y + 10, 440, 16, n / cap, ITEMS[item].color);
  const have = c.inventory[item] ?? 0;
  const [text, size] = loadLabel(batchTag("load", m, item, c.inventory), have);
  ui.button(`op:load:${item}`, text, 492, y - 8, 140, 38, have > 0 && n < cap, ITEMS[item].color, size);
}
