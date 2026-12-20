import { ITEMS } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { coverage, type NetworkStats } from "../../../shared/rules/network";
import { cycleOf } from "../../../shared/rules/production";
import { C } from "../HoloUI";
import type { HoloContext } from "../pages/context";
import { ingredient } from "../pages/machine/assembler";
import { powerBlock, units } from "../pages/machine/common";
import { batchTake } from "../pages/tools/transferBatch";

export function millPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c,
    recipe = cycleOf(m)!,
    cap = MACHINES[m.type].capacity;
  const [id, count] = recipe.makes,
    made = units(m.output);
  ui.button(`codex:${id}`, `${ITEMS[id].name.toUpperCase()} ×${count}`, 36, 236, 362, 40, true, C.cyan, 17);
  const rate = (count * 60) / recipe.seconds;
  ui.text(`${m.working ? +(rate * coverage(net)).toFixed(1) : 0} / ${rate} min⁻¹`, 632, 256, {
    size: 17,
    align: "right",
    color: C.ok,
  });
  recipe.uses.forEach(([item, n], i) => {
    ingredient(c, m, item, n, String(i + 1), 308 + i * 54);
    ui.region(`codex:${item}`, 36, 293 + i * 54, 340, 36);
  });
  if (recipe.fluid) {
    ui.button(
      "codex:pump",
      `${t("codex.fluidWater")} · ${Math.floor(m.water)} / ${MACHINES[m.type].tank} L · ${(recipe.fluid[1] * 60) / recipe.seconds} L/min`,
      36,
      364,
      420,
      39,
      true,
      C.cyan,
      16,
    );
  }
  ui.bar(36, 463, 596, 8, m.progress, C.ok);
  ui.text(t("holoMachine.outLabel", { name: ITEMS[id].short }), 36, 510, { size: 17, bold: true });
  ui.text(`${made} / ${cap}`, 476, 510, { size: 16, align: "right" });
  ui.bar(36, 527, 440, 14, made / cap, ITEMS[id].color);
  ui.button(
    "op:take",
    made ? t("holoMachine.take", { n: batchTake(made) }) : t("holoMachine.emptyF"),
    492,
    505,
    140,
    38,
    made > 0,
    C.ok,
  );
  powerBlock(c, m, net, 572);
}
