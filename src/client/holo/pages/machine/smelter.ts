import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { SMELTING, smeltRecipe } from "../../../../shared/data/production/smelting";
import type { MachineState } from "../../../../shared/net/protocol";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { powerBlock, units } from "./common";

/** Smelter: ore in, the cycle under way, ingots out; buttons to load ore and collect ingots. */
export function smelterPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.smelter.capacity;
  const r = smeltRecipe(m.recipe) ?? SMELTING[0];
  if (!r) return;
  const ore = m.input[r.input] ?? 0;
  const made = units(m.output);
  label(ui, `ENTRADA · ${ITEMS[r.input].name.toUpperCase()}`, 36, 250);
  ui.bar(36, 272, 596, 22, ore / cap, ITEMS[r.input].color);
  ui.text(`${ore} / ${cap}`, 632, 312, { size: 17, bold: true, align: "right" });
  const rate = m.working ? Math.round((60 / r.seconds) * r.outCount * coverage(net)) : 0;
  ui.text(`Fundiendo: ${rate} lingotes/min`, 36, 312, { size: 16, color: C.dim });
  ui.bar(36, 334, 596, 8, m.progress, m.working ? C.ok : C.dim);
  label(ui, `SALIDA · ${ITEMS[r.output].name.toUpperCase()}`, 36, 366);
  ui.bar(36, 386, 596, 22, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  ui.text(`${made} / ${cap}`, 632, 428, { size: 17, bold: true, align: "right" });
  powerBlock(c, m, net, 444);
  const have = c.inventory[r.input] ?? 0;
  const canLoad = have > 0 && units(m.input) < cap;
  ui.button(`op:load:${r.input}`, `CARGAR MENA (${have})`, 36, 540, 290, 56, canLoad, ITEMS[r.input].color);
  ui.button("op:take", made > 0 ? `RECOGER ×${made}` : "SIN LINGOTES", 342, 540, 290, 56, made > 0, C.ok);
}
