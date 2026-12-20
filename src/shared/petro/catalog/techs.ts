import type { Cost } from "../../data/recipes";
import type { TechDef, TechId } from "../../data/tech";

/** The ten technologies of the petrochemical industry, on their own page of the tree (they hang from "Refinado"). */
export const PETRO_TECH_IDS = [
  ...(["oil_survey", "hydrocarbons", "hydraulics", "distillation", "liquid_logistics"] as const),
  ...(["polymers", "petrochem", "fuels", "electrochem", "combined_cycle"] as const),
] as const;
export type PetroTech = (typeof PETRO_TECH_IDS)[number];

type Row = [
  id: PetroTech,
  col: number,
  row: number,
  name: string,
  requires: readonly TechId[],
  cost: Cost,
  text: string,
];
const ROWS: Row[] = [
  [
    ...(["oil_survey", 0, 2, "Prospección petrolífera", ["refining"]] as const),
    { circuit: 30, steel_beam: 30, pipe: 20 },
    "El escáner (V) localiza yacimientos petrolíferos en tierra y bajo el mar. Balancín Mk.1 y contenedores de fluidos.",
  ],
  [
    ...(["hydrocarbons", 1, 1, "Extracción de hidrocarburos", ["oil_survey"]] as const),
    { steel_beam: 40, circuit: 30, metal_sheet: 30 },
    "Depósito industrial de 12.000 L, soporte múltiple de tuberías y medidor de caudal.",
  ],
  [
    ...(["hydraulics", 1, 3, "Ingeniería hidráulica avanzada", ["oil_survey"]] as const),
    { pipe: 40, copper_wire: 40, casing: 10 },
    "Presión: bomba Mk.1 para subir fluidos, válvulas antirretorno y reguladoras, distribuidor por prioridad y cruce.",
  ],
  [
    ...(["distillation", 2, 1, "Destilación industrial", ["hydrocarbons"]] as const),
    { concrete: 40, metal_sheet: 40, circuit: 40, crude_oil: 20 },
    "La torre de destilación separa el crudo en nafta, fuelóleo y gas a la vez. El generador de combustible los quema.",
  ],
  [
    ...(["liquid_logistics", 2, 3, "Logística de líquidos", ["hydraulics", "hydrocarbons"]] as const),
    { metal_sheet: 60, casing: 20, pipe: 40 },
    "Envasadora y desenvasadora, vagón cisterna y estación ferroviaria de líquidos: el crudo viaja entre regiones.",
  ],
  [
    ...(["polymers", 3, 0, "Polímeros avanzados", ["distillation"]] as const),
    { polymer: 60, sulfur: 40, casing: 20 },
    "Planta de polímeros: plástico, caucho, fibra de carbono y resina. Cable aislado, juntas, estatores y motores.",
  ],
  [
    ...(["petrochem", 3, 2, "Petroquímica", ["distillation", "hydraulics"]] as const),
    { alloy: 40, casing: 20, advanced_circuit: 20, polymer: 40 },
    "Craqueo, planta química y de tratamiento, torre de perforación Mk.2 y gran depósito de 60.000 L.",
  ],
  [
    ...(["fuels", 4, 0, "Ingeniería de combustibles", ["polymers"]] as const),
    { alloy: 40, gasket: 20, advanced_circuit: 20 },
    "Refinería de combustible, turbina de gas de 6 MW y estación de repostaje para el Rover.",
  ],
  [
    ...(["electrochem", 4, 2, "Electroquímica", ["petrochem", "polymers"]] as const),
    { catalyst: 10, insulated_cable: 40, casing: 20 },
    "Electrolizador: hidrógeno y oxígeno. Turbocombustible, craqueo catalítico y ácido con oxígeno.",
  ],
  [
    ...(["combined_cycle", 4, 4, "Generación de ciclo combinado", ["petrochem", "fuels", "liquid_logistics"]] as const),
    { motor: 30, composite: 30, advanced_circuit: 40, packed_fuel: 40 },
    "Central de ciclo combinado de 12 MW, bomba de presión Mk.2, plataforma marina y terminal de 240.000 L.",
  ],
];

export const PETRO_TECHS: TechDef[] = ROWS.map(([id, col, row, name, requires, cost, description]) => ({
  ...{ id, name, description, requires: [...requires], cost, col, row, tree: "petro" as const },
}));
