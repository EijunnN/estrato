import type { PetroTech } from "../../../../petro/catalog/techs";

const row = (name: string, description: string) => ({ name, description });
export const EN_PETRO_TECHS: Record<PetroTech, { name: string; description: string }> = {
  oil_survey: row(
    "Oil Prospecting",
    "The scanner (V) finds oil deposits on land and under the sea. Pumpjack Mk.1 and fluid containers.",
  ),
  hydrocarbons: row("Hydrocarbon Extraction", "A 12,000 L industrial tank, the multi-pipe support and the flow meter."),
  hydraulics: row(
    "Advanced Hydraulic Engineering",
    "Pressure: a Mk.1 pump to lift fluids, check and flow valves, a priority distributor and a crossing.",
  ),
  distillation: row(
    "Industrial Distillation",
    "The distillation tower splits crude into naphtha, fuel oil and gas at once. The fuel generator burns them.",
  ),
  liquid_logistics: row(
    "Liquid Logistics",
    "Packager and unpackager, the tank wagon and the liquid rail station: crude travels between regions.",
  ),
  polymers: row(
    "Advanced Polymers",
    "The polymer plant: plastic, rubber, carbon fiber and resin. Insulated cable, gaskets, stators and motors.",
  ),
  petrochem: row(
    "Petrochemistry",
    "Cracking, the chemical and treatment plants, the Mk.2 drilling derrick and a 60,000 L large tank.",
  ),
  fuels: row("Fuel Engineering", "The fuel refinery, a 6 MW gas turbine and a refuelling station for the Rover."),
  electrochem: row(
    "Electrochemistry",
    "The electrolyzer: hydrogen and oxygen. Turbofuel, catalytic cracking and acid with oxygen.",
  ),
  combined_cycle: row(
    "Combined Cycle Generation",
    "A 12 MW combined cycle plant, the Mk.2 pressure pump, the offshore platform and a 240,000 L terminal.",
  ),
};
