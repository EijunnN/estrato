import { type CampaignState, type ObjectiveId, phaseDef } from "../../shared/campaign/phases";
import type { ItemId } from "../../shared/data/items";
import { RECIPES } from "../../shared/data/recipes";
import { recipeUnlocked, type TechState } from "../../shared/data/tech";
import type { MachineState } from "../../shared/net/protocol";

const goals: Partial<Record<ObjectiveId, ItemId[]>> = {
  recon: ["extractor"],
  first_power: ["extractor", "generator", "cable"],
  smelt_nexus: ["smelter", "nexus"],
  first_belt: ["belt", "storage"],
  compound: ["foundation", "assembler"],
  steam: ["pump", "turbine", "pipe"],
  toxic: ["gas_collector", "extractor"],
  heavy_logistics: ["train_station", "drone_port"],
  high_power: ["manufacturer", "solar", "battery"],
  fission: ["reactor"],
  strata: ["deep_drill"],
  cryogenics: ["cryostat"],
  confinement: ["containment"],
  graviton: ["graviton_synth"],
  levitation: ["grav_lift"],
  plasma: ["fusion"],
  antipower: ["annihilator"],
};
export function suggest(
  s: CampaignState,
  tech: TechState,
  machines: Iterable<MachineState>,
  inventory: Partial<Record<ItemId, number>> = {},
  structures: Iterable<{ type: string }> = [],
) {
  if (s.completed || tech.sandbox) return;
  const objective = phaseDef(s).objectives.find((x) => !s.done.includes(x.id));
  if (!objective) return;
  const items = goals[objective.id] ?? [];
  if (!items.length) return;
  const built = new Set<string>();
  for (const m of machines) built.add(m.type);
  if (items.includes("foundation"))
    for (const s of structures)
      if (s.type === "foundation") {
        built.add(s.type);
        break;
      }
  for (const item of items)
    if (!built.has(item) && !inventory[item]) {
      const r = RECIPES.find((r) => r.output === item && recipeUnlocked(r, tech));
      if (r) return r;
    }
}
