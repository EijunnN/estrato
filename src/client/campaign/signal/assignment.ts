import { t } from "../../../shared/i18n/t";
import type { FirstJob } from "../../../shared/net/campaignMsgs";
import type { Inventory, MachineState } from "../../../shared/net/protocol";
import type { Hint } from "../../aura/guide";
import type { Session } from "../../session/Session";

export const assignment = new WeakMap<Session, FirstJob["item"]>();
export function taskHint(
  item: FirstJob["item"] | undefined,
  inventory: Inventory,
  machines: MachineState[],
): Hint | undefined {
  if (!item) return;
  const nexus = machines.find((m) => m.type === "nexus");
  if (inventory[item] && nexus)
    return {
      line: "delivery",
      action: t("hud.carryDocks"),
      target: { machine: nexus },
      button: `phase:deliver:${item}`,
    };
  if (item !== "copper_ingot") return;
  const furnace = machines.find((m) => m.type === "smelter" && m.recipe === item);
  if (furnace?.output.copper_ingot)
    return { line: "copper", action: t("hud.takeCopper"), target: { machine: furnace }, button: "op:take" };
  if (!inventory.copper_ore) return { line: "copper", action: t("hud.mineCopper"), target: "copper" };
  if (furnace)
    return { line: "copper", action: t("hud.loadCopper"), target: { machine: furnace }, button: "op:load:copper_ore" };
  if (machines.some((m) => m.type === "smelter")) return { line: "copper", action: t("hud.makeCopper") };
}
