import type { MachineType } from "../data/machines";
import { refineRecipe } from "../data/production/refining";
import type { FluidKind } from "../fluids/kinds";
import { t } from "../i18n/t";
import { isBigTank, isWell } from "../petro/types";
import { isLab } from "../physics/catalog";

export { FLUIDS, type FluidKind, isFluid } from "../fluids/kinds";

/** Why a pipe may not join two networks of different fluids. */
export const MIX_REASON = () => t("build.fluidMix");

/** What a machine does with its pipe's fluid: gives it out, takes it in, holds it either way, or only carries it. */
export type FluidRole = "source" | "sink" | "buffer" | "none";

const ROLES: Partial<Record<MachineType, FluidRole>> = {
  pump: "source",
  pump2: "source",
  pump3: "source",
  pump4: "source",
  concrete_plant: "sink",
  thermal: "sink",
  gas_collector: "source",
  turbine: "sink",
  reactor: "sink",
  fusion: "sink",
  annihilator: "sink",
  refinery: "sink",
  fluid_tank: "buffer",
};

export const fluidRole = (type: MachineType): FluidRole =>
  isLab(type) ? "sink" : isWell(type) ? "source" : isBigTank(type) ? "buffer" : (ROLES[type] ?? "none");

/** What a machine needs to know its fluid: a refinery's recipe, a tank's adopted fluid. */
export interface FluidHolder {
  type: MachineType;
  recipe?: string | null;
  fluid?: FluidKind | null;
  lock?: FluidKind | null;
}

/**
 * The fluid a machine gives or takes (null: none, or any): pumps, turbines and reactors water, collectors gas, a
 * refinery whatever its recipe needs, a tank whatever filled it (until it is emptied), supports nothing of their own.
 */
export function fluidOf(m: FluidHolder): FluidKind | null {
  if (isLab(m.type)) return m.type === "cryostat" ? "gas" : "water";
  if (
    m.type.startsWith("pump") ||
    m.type === "concrete_plant" ||
    m.type === "thermal" ||
    m.type === "turbine" ||
    m.type === "fusion" ||
    m.type === "annihilator" ||
    m.type === "reactor"
  )
    return "water";
  if (m.type === "gas_collector") return "gas";
  if (isWell(m.type)) return "crude";
  if (isBigTank(m.type) || m.type === "fluid_dock") return m.fluid ?? m.lock ?? null;
  if (m.type === "refinery") return refineRecipe(m.recipe)?.fluid ?? null;
  if (m.type === "fluid_tank") return m.fluid ?? null;
  return null;
}
