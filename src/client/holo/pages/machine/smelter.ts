import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { SMELTING, type SmeltRecipe, smeltRecipe } from "../../../../shared/data/production/smelting";
import { t } from "../../../../shared/i18n/t";
import type { MachineState } from "../../../../shared/net/protocol";
import type { NetworkStats } from "../../../../shared/rules/network";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { rateLine } from "../tools/machineControls";
import { batchTag, batchTake } from "../tools/transferBatch";
import { powerBlock, units } from "./common";

/** Recipe buttons: the four in one row inside the left column (36..632), as on the assembler. */
const BTN_W = 144;
const BTN_STEP = 150;

/** What a recipe is called on its button: the ingot it makes, or "slag → ferrite" for the recycling one. */
export const smeltName = (r: SmeltRecipe) =>
  (r.id === r.output ? ITEMS[r.output].short : t("holoMachine.smeltSlag")).toUpperCase();

/** Smelter: the recipe picker, ore in, the cycle under way, ingots out; buttons to load ore and collect ingots. */
export function smelterPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.smelter.capacity;
  const r = smeltRecipe(m.recipe) ?? SMELTING[0];
  if (!r) return;
  const ore = m.input[r.input] ?? 0;
  const made = units(m.output);
  label(ui, t("holoMachine.recipe"), 36, 240);
  SMELTING.forEach((option, i) => {
    const x = 36 + i * BTN_STEP;
    const color = ITEMS[option.output].color;
    if (option.id === r.id) {
      // The recipe in use: lit in its ingot's color (picking it again changes nothing).
      ui.fill(x, 252, BTN_W, 36, `${color}40`);
      ui.stroke(x, 252, BTN_W, 36, color, 2);
      ui.text(`● ${smeltName(option)}`, x + BTN_W / 2, 271, {
        size: 15,
        bold: true,
        align: "center",
        maxW: BTN_W - 12,
      });
    } else ui.button(`op:recipe:${option.id}`, smeltName(option), x, 252, BTN_W, 36, true, color, 15);
  });
  label(ui, t("holoMachine.inLabel", { name: ITEMS[r.input].name.toUpperCase() }), 36, 310);
  ui.text(`${ore} / ${cap}`, 632, 310, { size: 16, bold: true, align: "right" });
  ui.bar(36, 320, 596, 18, ore / cap, ITEMS[r.input].color);
  ui.text(rateLine(m, net) ?? "", 36, 356, { size: 15, color: C.dim });
  ui.bar(36, 368, 596, 8, m.progress, m.working ? C.ok : C.dim);
  label(ui, t("holoMachine.outLabel", { name: ITEMS[r.output].name.toUpperCase() }), 36, 398);
  ui.text(`${made} / ${cap}`, 632, 398, { size: 16, bold: true, align: "right" });
  ui.bar(36, 408, 596, 18, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  powerBlock(c, m, net, 444);
  const have = c.inventory[r.input] ?? 0;
  const canLoad = have > 0 && units(m.input) < cap;
  const tag = batchTag("load", m, r.input, c.inventory);
  const name = ITEMS[r.input].short.toUpperCase();
  ui.button(
    `op:load:${r.input}`,
    tag ? t("holoMachine.loadOreTag", { name, tag, have }) : t("holoMachine.loadOre", { name, have }),
    36,
    540,
    290,
    56,
    canLoad,
    ITEMS[r.input].color,
  );
  ui.button(
    "op:take",
    made > 0 ? t("holoMachine.take", { n: batchTake(made) }) : t("holoMachine.noIngots"),
    342,
    540,
    290,
    56,
    made > 0,
    C.ok,
  );
}
