import type { MachineType } from "../data/machines";
import { refineRecipe } from "../data/production/refining";
import { EN_FLUIDS } from "../i18n/catalog/en/fluids";
import { localize } from "../i18n/localize";
import { t } from "../i18n/t";
import { isLab } from "../physics/catalog";

/**
 * Typed fluids: every pipe network carries one fluid, water or gas, never both. Water comes from pumps on a lake and
 * goes to turbine boilers, reactors and the refinery's washing recipes; stratum gas comes from gas collectors in toxic
 * zones and goes to the refinery's polymer and fuel-rod recipes. Tanks hold either, whichever fills them first.
 */
export type FluidKind = "water" | "gas";

export const FLUIDS: Record<FluidKind, { name: string; upper: string; color: string }> = localize(
  "fluids",
  {
    water: { name: "Agua", upper: "AGUA", color: "#38c8ff" },
    gas: { name: "Gas estrático", upper: "GAS", color: "#a0ff2e" },
  },
  { en: EN_FLUIDS },
  ["name", "upper"],
);

export const isFluid = (v: unknown): v is FluidKind => v === "water" || v === "gas";

/** Why a pipe may not join two networks of different fluids. */
export const MIX_REASON = () => t("build.fluidMix");

/** What a machine does with its pipe's fluid: gives it out, takes it in, holds it either way, or only carries it. */
export type FluidRole = "source" | "sink" | "buffer" | "none";

const ROLES: Partial<Record<MachineType, FluidRole>> = {
  pump: "source",
  pump2: "source",
  pump3: "source",
  pump4: "source",
  thermal: "sink",
  gas_collector: "source",
  turbine: "sink",
  reactor: "sink",
  fusion: "sink",
  annihilator: "sink",
  refinery: "sink",
  fluid_tank: "buffer",
};

export const fluidRole = (type: MachineType): FluidRole => (isLab(type) ? "sink" : (ROLES[type] ?? "none"));

/** What a machine needs to know its fluid: a refinery's recipe, a tank's adopted fluid. */
export interface FluidHolder {
  type: MachineType;
  recipe?: string | null;
  fluid?: FluidKind | null;
}

/**
 * The fluid a machine gives or takes (null: none, or any): pumps, turbines and reactors water, collectors gas, a
 * refinery whatever its recipe needs, a tank whatever filled it (until it is emptied), supports nothing of their own.
 */
export function fluidOf(m: FluidHolder): FluidKind | null {
  if (isLab(m.type)) return m.type === "cryostat" ? "gas" : "water";
  if (
    m.type.startsWith("pump") ||
    m.type === "thermal" ||
    m.type === "turbine" ||
    m.type === "fusion" ||
    m.type === "annihilator" ||
    m.type === "reactor"
  )
    return "water";
  if (m.type === "gas_collector") return "gas";
  if (m.type === "refinery") return refineRecipe(m.recipe)?.fluid ?? null;
  if (m.type === "fluid_tank") return m.fluid ?? null;
  return null;
}
