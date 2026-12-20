import type { ItemId } from "../data/items";
import type { Cost } from "../data/recipes";
import { EN_PHASES } from "../i18n/catalog/en/campaign/phases";
import { t } from "../i18n/t";
import { EXPANSION_PHASES, EXPANSIONS } from "./expansions";
import { localizePhase } from "./phaseText";

/**
 * The co-op campaign "Control Orbital · Proyecto Estrato": four phases the whole room plays through together. Each
 * phase has operational objectives (read from the world itself, see server/campaign/detect.ts) and a phase cargo
 * delivered at any research nexus; with both done the phase is sealed and launched to orbit from a nexus. The server
 * owns the state; this file holds the data and the pure rules.
 */

export type ObjectiveId =
  | import("../orbit/catalog").Deed
  | import("../horizon/catalog").HorizonDeed
  | "recon"
  | "first_power"
  | "smelt_nexus"
  | "first_belt"
  | "compound"
  | "steam"
  | "toxic"
  | "heavy_logistics"
  | "high_power"
  | "fission"
  | "integrated"
  | "strata"
  | "cryogenics"
  | "confinement"
  | "graviton"
  | "field"
  | "levitation"
  | "grav_logistics"
  | "warp"
  | "plasma"
  | "antipower"
  | "dual_grid";

export interface ObjectiveDef {
  id: ObjectiveId;
  name: string;
  /** What to do, one line. */
  hint: string;
}

export interface PhaseDef {
  n: number;
  name: string;
  objectives: ObjectiveDef[];
  cargo: Cost;
}

const o = (id: ObjectiveId, name: string, hint: string): ObjectiveDef => ({ id, name, hint });

export const PHASES: readonly PhaseDef[] = [
  {
    n: 1,
    name: "Infraestructura Inicial",
    objectives: [
      o("recon", "Reconocimiento", "Escanea con V, extrae ferrita y recoge ramas del suelo"),
      o("first_power", "Primera energía", "Fabrica (Q) Extractor, Generador y Cable; conéctalos y mete ramas (E)"),
      o("smelt_nexus", "Fundición y Nexo", "Coloca una Fundidora y un Nexo de investigación"),
      o(
        "first_belt",
        "Primera automatización",
        "Investiga Logística básica (K) y tiende una cinta a un Almacén o Nexo",
      ),
    ],
    cargo: { ferrite_ingot: 60, copper_ingot: 40 },
  },
  {
    n: 2,
    name: "Frontera Industrial y Gases",
    objectives: [
      o("compound", "Producción compuesta", "Un Ensamblador trabajando y 4 Cimientos colocados"),
      o("steam", "Vapor presurizado", "Bomba de agua por tubería a una Turbina que genere energía"),
      o("toxic", "Atmósfera hostil", "Respirador R-7, Extractor en Titanio y Colector de gas a Tanque o Refinería"),
    ],
    cargo: { steel_beam: 80, circuit: 60, polymer: 50 },
  },
  {
    n: 3,
    name: "Red de Largo Alcance",
    objectives: [
      o("heavy_logistics", "Logística pesada", "Ruta de Drones (ENVÍO y RECEPCIÓN en un canal) o Tren en una línea"),
      o("high_power", "Alta potencia y manufactura", "Manufacturador y Reactor en marcha, o Solar + Batería en red"),
    ],
    cargo: { heavy_frame: 40, quantum_cpu: 30, power_cell: 30 },
  },
  {
    n: 4,
    name: "Ensamblaje Orbital: Proyecto Estrato",
    objectives: [
      o("fission", "Fisión operativa", "Un Reactor de 3 MW trabajando refrigerado por agua"),
      o("integrated", "Red integrada", "Una ruta de Drones y una línea de Tren activas a la vez"),
    ],
    // The launch itself burns turbofuel and flies on composite: no orbit without a refinery (G11).
    cargo: {
      orbital_module: 50,
      propulsion_core: 25,
      heavy_frame: 60,
      quantum_cpu: 40,
      packed_turbofuel: 40,
      composite: 40,
    },
  },
];

for (const [i, p] of PHASES.entries()) localizePhase(p, EN_PHASES[i]!);

export const LAST_PHASE = PHASES.length;
export const ALL_PHASES = [...PHASES, ...EXPANSION_PHASES];
export { ENERGY_PHASE, QUANTUM_PHASE } from "./expansions";

/** The room's campaign as saved and sent to players. */
export interface CampaignState {
  /** The phase in play, 1..4, or 5–9 after accepting an expansion (expansions.ts). */
  phase: number;
  /** Objectives of the phase in play already met (they stay met). */
  done: ObjectiveId[];
  /** What the phase cargo has received so far. */
  cargo: Cost;
  /** One-off deeds the objectives read: "ferrite", "branches", "scan". */
  flags: string[];
  /** Derived by the server from the shared factory's progress. */
  industryPending?: boolean;
  completed: boolean;
}

export const freshCampaign = (): CampaignState => ({ phase: 1, done: [], cargo: {}, flags: [], completed: false });

export const phaseDef = (s: Pick<CampaignState, "phase">): PhaseDef =>
  EXPANSIONS[s.phase]?.def ?? PHASES[Math.min(Math.max(1, s.phase), LAST_PHASE) - 1]!;

const OBJECTIVE_IDS = new Set<string>(ALL_PHASES.flatMap((p) => p.objectives.map((x) => x.id)));

/** A saved or received campaign made safe: unknown fields dropped, numbers clamped (missing: a fresh one). */
export function sanitizeCampaign(raw: unknown): CampaignState {
  const s = freshCampaign();
  if (!raw || typeof raw !== "object") return s;
  const r = raw as Partial<Record<keyof CampaignState, unknown>>;
  if (typeof r.phase === "number" && Number.isFinite(r.phase))
    s.phase = EXPANSIONS[r.phase] ? r.phase : Math.min(Math.max(1, Math.floor(r.phase)), LAST_PHASE);
  const ids = phaseDef(s).objectives.map((x) => x.id);
  if (Array.isArray(r.done)) s.done = ids.filter((id) => (r.done as unknown[]).includes(id));
  const cost = phaseDef(s).cargo;
  if (r.cargo && typeof r.cargo === "object")
    for (const [item, need] of Object.entries(cost) as [ItemId, number][]) {
      const got = (r.cargo as Record<string, unknown>)[item];
      if (typeof got === "number" && got > 0) s.cargo[item] = Math.min(need, Math.floor(got));
    }
  if (Array.isArray(r.flags)) s.flags = r.flags.filter((f): f is string => typeof f === "string").slice(0, 16);
  s.completed = r.completed === true;
  return s;
}

/** [item, needed, delivered] for each material of the phase cargo. */
export function cargoNeeds(s: CampaignState): Array<[ItemId, number, number]> {
  return (Object.entries(phaseDef(s).cargo) as [ItemId, number][]).map(([item, need]) => [
    item,
    need,
    s.cargo[item] ?? 0,
  ]);
}

/** Share of the phase cargo delivered, 0..1. */
export function cargoFraction(s: CampaignState): number {
  let need = 0;
  let got = 0;
  for (const [, n, g] of cargoNeeds(s)) {
    need += n;
    got += Math.min(n, g);
  }
  return need > 0 ? got / need : 1;
}

/** How many more of `item` the phase cargo takes (none once the campaign is complete). */
export function cargoStillNeeded(s: CampaignState, item: ItemId): number {
  if (s.completed) return 0;
  const need = phaseDef(s).cargo[item] ?? 0;
  return Math.max(0, need - (s.cargo[item] ?? 0));
}

export const objectivesMet = (s: CampaignState) => phaseDef(s).objectives.every((x) => s.done.includes(x.id));

/** Every objective met and the cargo full: the phase may be sealed and launched from a nexus. */
export const phaseReady = (s: CampaignState) =>
  !s.completed && !s.industryPending && objectivesMet(s) && cargoFraction(s) >= 1;

/** Objectives met in a phase that asks for no cargo (phase 9): it closes itself, with nothing to launch. */
export const selfSealing = (s: CampaignState) =>
  !s.completed && !s.industryPending && objectivesMet(s) && !Object.keys(phaseDef(s).cargo).length;

export const isObjectiveId = (v: unknown): v is ObjectiveId => typeof v === "string" && OBJECTIVE_IDS.has(v);

/** The badge the final launch awards. */
export const colonyBadge = () => t("campaign.colonyBadge");
