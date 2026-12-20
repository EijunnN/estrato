import type { ItemId } from "../../data/items";
import type { AssembleRecipe } from "../../data/production/assembling";
import type { PetroTech } from "./techs";

type Pair = [ItemId, number];
const row = (output: ItemId, a: Pair, b: Pair, outCount: number, seconds: number, tech: PetroTech): AssembleRecipe => ({
  ...{ id: output, output, outCount, seconds, tech },
  inputs: [
    { item: a[0], count: a[1] },
    { item: b[0], count: b[1] },
  ],
});

/** What the assembler learns with the petrochemical industry: sealing, wiring and the electric motor's chain. */
export const PETRO_ASSEMBLING: AssembleRecipe[] = [
  row("fluid_container", ["metal_sheet", 1], ["polymer", 1], 4, 4, "oil_survey"),
  row("insulated_cable", ["copper_wire", 3], ["rubber", 1], 2, 4, "polymers"),
  row("gasket", ["rubber", 1], ["metal_sheet", 1], 2, 4, "polymers"),
  row("composite", ["carbon_fiber", 2], ["resin", 2], 1, 6, "polymers"),
  row("stator", ["insulated_cable", 2], ["metal_sheet", 1], 1, 4, "polymers"),
  row("rotor", ["steel_beam", 2], ["bearing", 1], 1, 4, "polymers"),
  row("motor", ["rotor", 1], ["stator", 1], 1, 4, "polymers"),
  row("chem_filter", ["polymer", 2], ["coal", 1], 1, 4, "petrochem"),
];
