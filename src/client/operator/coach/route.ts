import { type CampaignState, phaseReady } from "../../../shared/campaign/phases";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { RECIPES } from "../../../shared/data/recipes";
import { TECH_BY_ID, type TechId, type TechState, techDone } from "../../../shared/data/tech";
import { t } from "../../../shared/i18n/t";
import { contract, PETRO_STEP, projects } from "../../../shared/industry/contracts";
import { C } from "../../holo/HoloUI";
import type { HoloContext } from "../../holo/pages/context";

function pending(tech: TechState, id: TechId): TechId | undefined {
  if (techDone(tech, id)) return;
  for (const dep of TECH_BY_ID[id].requires) {
    const missing = pending(tech, dep);
    if (missing) return missing;
  }
  return id;
}
export function shortcut(tech: TechState, item: ItemId) {
  const unlock = RECIPES.find((r) => r.output === item)?.tech;
  const next = unlock && pending(tech, unlock);
  return next
    ? { action: `research-go:${next}`, label: `K · ${TECH_BY_ID[next].name}` }
    : { action: `codex:${item}`, label: ITEMS[item].name };
}
function kits(s: CampaignState, step?: number): ItemId[] {
  if (s.completed || phaseReady(s)) return [];
  if (s.phase === 2 && s.done.includes("compound") && !s.done.includes("steam")) return ["pump", "pipe", "turbine"];
  if (s.phase !== 4) return [];
  if (!s.done.includes("fission")) return ["reactor", "pump", "pipe"];
  if (!s.done.includes("integrated") || (step !== undefined && step < PETRO_STEP))
    return ["train_station", "drone_port"];
  if (step === PETRO_STEP) return ["oil_pump", "distiller", "fuel_refinery"];
  return ["packed_turbofuel", "composite"];
}
export function pathButtons(c: HoloContext) {
  const { ui, campaign: s, project } = c;
  const service =
    s.completed && s.phase === 9 && project !== undefined && project >= projects.length
      ? contract(project, c.classic).specialty
      : undefined;
  if (service) ui.text(t(`operator.${service}`), 36, 337, { size: 15, maxW: 558, color: C.amber });
  const items = service ? [service] : kits(s, project);
  const buttons = new Map(
    items.map((item) => {
      const b = shortcut(c.tech, item);
      return [b.action, b.label];
    }),
  );
  if (!buttons.size) return;
  const width = 560 / buttons.size;
  let x = 36;
  for (const [id, label] of buttons) {
    ui.button(id, label, x, 351, width - 5, 30, true, C.cyan, 14);
    x += width;
  }
}
