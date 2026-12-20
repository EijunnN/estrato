import { EN_FLUIDS } from "../i18n/catalog/en/fluids";
import { localize } from "../i18n/localize";

/**
 * Typed fluids: every pipe circuit carries one of them and never two. Water and stratum gas came first (pumps and gas
 * collectors); crude oil and what the refineries make of it came with the petrochemical industry (G11).
 */
export const FLUID_KINDS = [
  ...(["water", "gas", "crude", "naphtha", "heavy_oil", "fuel"] as const),
  ...(["turbofuel", "lubricant", "acid", "hydrogen", "oxygen", "wastewater"] as const),
] as const;
export type FluidKind = (typeof FLUID_KINDS)[number];

export interface FluidDef {
  name: string;
  /** The capitalized label on a gauge. */
  upper: string;
  color: string;
  /** Energy a fuel generator, a gas turbine or a combined cycle gets from one litre (MJ); 0: it does not burn. */
  mj: number;
  /** Burns in a gas turbine (true) or in a fuel generator (false); both burn in a combined cycle. */
  gaseous?: boolean;
  description: string;
}

const row = (name: string, upper: string, color: string, mj: number, description: string, gaseous = false): FluidDef =>
  ({ name, upper, color, mj, description, ...(gaseous ? { gaseous } : {}) }) satisfies FluidDef;

export const FLUIDS: Record<FluidKind, FluidDef> = localize(
  "fluids",
  {
    water: row("Agua", "AGUA", "#38c8ff", 0, "Bombeada de lagos y mares. Refrigera, lava mena y se electroliza."),
    gas: row(
      ...(["Gas estrático", "GAS", "#a0ff2e", 0.6] as const),
      "Gas estrático de las zonas tóxicas y gas ligero de la destilación: el mismo circuito sirve para los dos.",
      true,
    ),
    crude: row("Petróleo crudo", "CRUDO", "#9a6ab0", 0, "Sale de los yacimientos. No arde: hay que destilarlo."),
    naphtha: row("Nafta", "NAFTA", "#ffd24a", 1.2, "Fracción ligera: base del plástico y del combustible refinado."),
    heavy_oil: row(
      "Fuelóleo pesado",
      "FUELÓLEO",
      "#8a4a1c",
      1.5,
      "Fracción densa: arde, se craquea o se hace lubricante.",
    ),
    fuel: row(
      "Combustible refinado",
      "COMBUSTIBLE",
      "#ff7a2e",
      2.4,
      "Mueve generadores, ciclos combinados y el Rover.",
    ),
    turbofuel: row("Turbocombustible", "TURBO", "#ff3d6e", 4, "Combustible hidrogenado de alto rendimiento."),
    lubricant: row("Lubricante industrial", "LUBRICANTE", "#c9a227", 0, "Para rodamientos y maquinaria de precisión."),
    acid: row("Ácido sulfúrico", "ÁCIDO", "#d7ff3a", 0, "Reactivo de catalizadores y tratamientos químicos."),
    hydrogen: row(
      "Hidrógeno",
      "HIDRÓGENO",
      "#e8f4ff",
      0.5,
      "De la electrólisis del agua. Hidrogena combustibles.",
      true,
    ),
    oxygen: row("Oxígeno", "OXÍGENO", "#7fb8ff", 0, "De la electrólisis del agua. Oxida el azufre en ácido."),
    wastewater: row(
      "Agua residual",
      "RESIDUAL",
      "#7d8a52",
      0,
      "Subproducto del craqueo y la química: hay que tratarla.",
    ),
  },
  { en: EN_FLUIDS },
  ["name", "upper", "description"],
);

export const isFluid = (v: unknown): v is FluidKind => typeof v === "string" && Object.hasOwn(FLUIDS, v);
/** Fluids a generator may burn: liquids in a fuel generator, gases in a gas turbine. */
export const burns = (kind: FluidKind) => FLUIDS[kind].mj > 0;
export const LIQUID_FUELS = FLUID_KINDS.filter((k) => burns(k) && !FLUIDS[k].gaseous);
export const GAS_FUELS = FLUID_KINDS.filter((k) => burns(k) && FLUIDS[k].gaseous);
/** Litres per minute, as every panel writes a flow given in litres per second. */
export const perMinute = (litresPerSecond: number) => Math.round(litresPerSecond * 60);
