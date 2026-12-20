import type { ItemId } from "../data/items";
import type { TechId } from "../data/tech";
import { type FluidKind, isFluid } from "../fluids/kinds";
import type { Plant } from "./types";

/**
 * What a plant does in one cycle: solids by belt and fluids by pipe in, solids and fluids out, all at once. Its
 * inlet flanges take `fluids` in order and its outlet flanges give `gives` in order, each on its own circuit; with
 * any outlet full the plant stops, so a by-product nobody takes has to be stored, burned, cracked or treated.
 */
export interface Process {
  id: string;
  machine: Plant;
  name: string;
  seconds: number;
  uses: Array<[ItemId, number]>;
  fluids: Array<[FluidKind, number]>;
  makes: Array<[ItemId, number]>;
  gives: Array<[FluidKind, number]>;
  tech?: TechId;
}

/** "crude 12, catalyst 1": litres of a fluid or units of an item, told apart by their id. */
function side(text: string) {
  const solids: Array<[ItemId, number]> = [];
  const wet: Array<[FluidKind, number]> = [];
  for (const part of text.split(",").filter((p) => p.trim())) {
    const [id = "", n] = part.trim().split(" ");
    if (isFluid(id)) wet.push([id, Number(n)]);
    else solids.push([id as ItemId, Number(n)]);
  }
  return { solids, wet };
}

type Head = [machine: Plant, id: string, name: string, seconds: number, tech?: TechId];
function row([machine, id, name, seconds, tech]: Head, ins: string, outs: string): Process {
  const i = side(ins);
  const o = side(outs);
  return {
    ...{ id, machine, name, seconds, uses: i.solids, fluids: i.wet, makes: o.solids, gives: o.wet },
    ...(tech ? { tech } : {}),
  };
}

/** Litres in one container, and the fluids a packager fills them with (crude goes into the G10 barrel). */
export const PACK_LITRES = 50;
export const PACKED: Partial<Record<FluidKind, ItemId>> = {
  crude: "crude_oil",
  naphtha: "packed_naphtha",
  heavy_oil: "packed_heavy_oil",
  fuel: "packed_fuel",
  turbofuel: "packed_turbofuel",
  lubricant: "packed_lubricant",
  acid: "packed_acid",
};
const packing = Object.entries(PACKED).flatMap(([fluid, item]) => [
  row(["packager", `pack_${fluid}`, "Envasar", 2], `fluid_container 1, ${fluid} ${PACK_LITRES}`, `${item} 1`),
  row(["unpackager", `unpack_${fluid}`, "Desenvasar", 2], `${item} 1`, `fluid_container 1, ${fluid} ${PACK_LITRES}`),
]);

export const PROCESSES: Process[] = [
  row(["distiller", "distill", "Destilación fraccionada", 6], "crude 12", "naphtha 6, heavy_oil 4, gas 2"),
  row(
    ["distiller", "distill_heavy", "Destilación pesada", 6, "petrochem"],
    "crude 12",
    "naphtha 3, heavy_oil 7, gas 2",
  ),
  row(["cracker", "crack", "Craqueo térmico", 12], "heavy_oil 8, water 4", "naphtha 5, gas 2, wastewater 2"),
  row(
    ["cracker", "crack_catalytic", "Craqueo catalítico", 24, "electrochem"],
    "catalyst 1, heavy_oil 16, water 8",
    "naphtha 16, gas 4, wastewater 4",
  ),
  row(["fuel_refinery", "refine_fuel", "Combustible refinado", 6], "naphtha 6", "fuel 3"),
  row(
    ["fuel_refinery", "refine_turbo", "Turbocombustible", 12, "electrochem"],
    "fuel 8, hydrogen 4",
    "turbofuel 5, wastewater 1",
  ),
  row(["polymer_plant", "plastic", "Plástico industrial", 6], "naphtha 3", "polymer 4"),
  row(["polymer_plant", "rubber", "Caucho sintético", 6], "sulfur 1, gas 2", "rubber 2"),
  row(["polymer_plant", "carbon_fiber", "Fibra de carbono", 8], "polymer 2, gas 2", "carbon_fiber 1"),
  row(["polymer_plant", "resin_synth", "Resina sintética", 6], "sulfur 1, naphtha 2", "resin 3, wastewater 1"),
  row(["chem_plant", "acid_basic", "Ácido por contacto", 6], "sulfur 2, water 4", "acid 2, wastewater 2"),
  row(["chem_plant", "acid", "Ácido con oxígeno", 6, "electrochem"], "sulfur 2, water 3, oxygen 2", "acid 4"),
  row(["chem_plant", "lubricant", "Lubricante", 6], "heavy_oil 2", "lubricant 4"),
  row(["chem_plant", "bearing", "Rodamiento de precisión", 6], "alloy 1, lubricant 2", "bearing 2"),
  row(["chem_plant", "catalyst", "Catalizador", 12], "nickel 2, acid 4", "catalyst 1, wastewater 2"),
  row(["electrolyzer", "electrolysis", "Electrólisis", 6], "water 6", "hydrogen 6, oxygen 3"),
  row(["treatment", "treat", "Depuración", 12], "wastewater 12", "sulfur 1, water 10"),
  row(
    ["treatment", "treat_filtered", "Depuración con filtros", 12],
    "chem_filter 1, wastewater 12",
    "sulfur 3, water 12",
  ),
  ...packing,
];
