import type { TechId } from "../data/tech";
import { REQUIRED_DECKS } from "../gravity/deeds";
import { HORIZON_PHASE } from "../horizon/catalog";
import { EN_ENERGY, EN_GRAVITY, EN_QUANTUM } from "../i18n/catalog/en/campaign/expansions";
import { t } from "../i18n/t";
import { orbitalPhase } from "../orbit/catalog";
import type { PhaseDef } from "./phases";
import { localizePhase } from "./phaseText";

/**
 * Optional contracts after the campaign: each starts at a Nexus once the one before is launched, and accepting it
 * grants the room its technology (it is never researched). Phase four stays a completed save until the crew opts in.
 */
export const QUANTUM_PHASE: PhaseDef = localizePhase(
  {
    n: 5,
    name: "El umbral cuántico",
    objectives: [
      { id: "strata", name: "Estratos profundos", hint: "Opera un extractor profundo sobre un yacimiento." },
      { id: "cryogenics", name: "Red criogénica", hint: "Refrigera el acelerador en marcha con una torre." },
      { id: "confinement", name: "Confinamiento", hint: "Estabiliza materia exótica y activa el fabricador cuántico." },
    ],
    cargo: { quantum_core: 12, superconductor: 32, stable_matter: 6 },
  },
  EN_QUANTUM,
);
export const ENERGY_PHASE: PhaseDef = localizePhase(
  {
    n: 6,
    name: "Revolución energética",
    objectives: [
      { id: "plasma", name: "Primera luz", hint: "Alimenta una red con la central de fusión." },
      { id: "antipower", name: "Antimateria", hint: "Pon en carga una central de antimateria." },
      { id: "dual_grid", name: "Red estelar", hint: "Une ambas centrales activas a un acelerador en marcha." },
    ],
    cargo: { fusion_cell: 24, antimatter: 8, quantum_core: 6 },
  },
  EN_ENERGY,
);
export const GRAVITY_PHASE: PhaseDef = localizePhase(
  {
    n: 7,
    name: "La gravedad es una elección",
    objectives: [
      { id: "graviton", name: "Síntesis gravitónica", hint: "Pon en marcha un sintetizador gravitónico." },
      { id: "field", name: "Campo propio", hint: "Activa un generador de campo en gravedad reducida o casi cero." },
      {
        id: "levitation",
        name: "Industria suspendida",
        hint: `Mantén ${REQUIRED_DECKS} cimientos antigravitacionales con anclaje activo y una máquina en marcha encima.`,
      },
      {
        id: "grav_logistics",
        name: "Carga sin peso",
        hint: "Mueve materiales por un conducto o un acoplador gravitacional.",
      },
      {
        id: "warp",
        name: "Motor de distorsión",
        hint: "Fabrica un motor de distorsión gravitatoria en la forja de campos.",
      },
    ],
    cargo: { warp_engine: 4, antigrav_core: 12, field_stabilizer: 24, grav_coil: 32 },
  },
  EN_GRAVITY,
);
export type ContractTech = TechId;
/** Phase number → its contract and the technology it grants. */
export const EXPANSIONS: Record<number, { def: PhaseDef; tech: TechId }> = {
  5: { def: QUANTUM_PHASE, tech: "physics" },
  6: { def: ENERGY_PHASE, tech: "energy" },
  8: { def: orbitalPhase, tech: "orbit" },
  7: { def: GRAVITY_PHASE, tech: "gravity" },
  9: { def: HORIZON_PHASE, tech: "horizon" },
};
export const LAST_EXPANSION = 9;
export const EXPANSION_PHASES = [QUANTUM_PHASE, ENERGY_PHASE, GRAVITY_PHASE, orbitalPhase, HORIZON_PHASE];
/** The phase whose contract grants `tech` (undefined: a technology researched the usual way). */
export const contractPhase = (tech: TechId | undefined) => [5, 6, 7, 8, 9].find((n) => EXPANSIONS[n]?.tech === tech);
/** What a player reads when a recipe or a machine waits for its contract. */
export const contractHint = (tech: TechId | undefined) =>
  t("campaign.contractHint", { n: String(contractPhase(tech)) });
