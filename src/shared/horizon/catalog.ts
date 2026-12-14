import type { PhaseDef } from "../campaign/phases";
import { localizePhase } from "../campaign/phaseText";
import type { ItemBody } from "../data/items";
import type { TechDef } from "../data/tech";
import { EN_BEARINGS, EN_HORIZON } from "../i18n/catalog/en/campaign/horizon/catalog";
import { localizeText } from "../i18n/localize";
import { t } from "../i18n/t";
import type { Inventory } from "../net/protocol";
import { orbitTech } from "../orbit/catalog";

function part(name: string, short: string, description: string, color: string, stackSize = 100): ItemBody {
  return { name, short, description, color, kind: "part", stackSize };
}
/** What Proyecto Horizonte adds to the tables: every one is made from G4–G7 goods and spent by a later step. */
export const HORIZON_ITEMS = {
  deep_probe: part(
    "Sonda de campo",
    "Sonda",
    "Ensamblador espacial · sensor, aleación y procesadores. Se despliega desde el observatorio y mide la singularidad.",
    "#9fe8ff",
    20,
  ),
  field_data: part(
    "Datos de campo",
    "Datos",
    "Telemetría que envían las sondas desplegadas. La piden la correlación, el navegador y la calibración de colectores.",
    "#7dffd0",
    200,
  ),
  deep_nav: part(
    "Navegador de espacio profundo",
    "Navegador",
    "Laboratorio orbital · datos de campo, núcleo oscuro y núcleos cuánticos. Guía a Umbra por la órbita de trabajo.",
    "#ffd38a",
    10,
  ),
  collector_core: part(
    "Núcleo colector",
    "Colector",
    "Calibrado en la base profunda con lentes, núcleo oscuro y datos de campo. El corazón de cada arco de la Corona.",
    "#ffb36b",
    20,
  ),
};
export const horizonTech: TechDef = {
  id: "horizon",
  name: "Horizonte de Sucesos",
  description: "Fase 9 · Mide la singularidad desde el observatorio y prepara la expedición.",
  requires: ["orbit"],
  cost: {},
  col: 0,
  row: 3,
};
/** The technologies of space, in the order the tree lists them: phase 8, then phase 9. */
export const SPACE_TECHS = [orbitTech, horizonTech];
export const HORIZON_GOALS = {
  echo: ["El eco de la singularidad", "Completa las tres mediciones del observatorio y fija la órbita de trabajo."],
  umbra: ["Expedición al límite", "Lleva a Umbra a la órbita de trabajo, estabiliza la base y déjala abastecida."],
  corona: ["La corona de extracción", "Activa el primer sector de la Corona y alimenta una red en superficie."],
  dawn: ["Primer amanecer", "Cumple los requisitos de puesta en marcha y activa la Corona de Horizonte."],
} as const;
export type HorizonDeed = keyof typeof HORIZON_GOALS;
export const HORIZON_PHASE: PhaseDef = localizePhase(
  {
    n: 9,
    name: "Proyecto Horizonte de Sucesos",
    objectives: (Object.keys(HORIZON_GOALS) as HorizonDeed[]).map((id) => ({
      id,
      name: HORIZON_GOALS[id][0],
      hint: HORIZON_GOALS[id][1],
    })),
    cargo: {},
  },
  EN_HORIZON,
);

/** Probe slots: three bearings around the disc, each with an inner (hot, fast) and an outer (safe, slow) orbit. */
export const SLOTS = 6;
const bearings = ["ALFA", "BETA", "GAMMA"];
localizeText<number>("bearings", bearings, { en: EN_BEARINGS });
export const BEARINGS: readonly string[] = bearings;
export const slotName = (i: number) =>
  t(i & 1 ? "horizon.slotOuter" : "horizon.slotInner", { bearing: BEARINGS[i >> 1]! });
/** G8.1 rates: seconds of held alignment, of a full network, picks to correlate, and what each pick spends. */
export const ECHO = {
  LENS_S: 20,
  LOCK: 0.05,
  NEAR: 0.13,
  NET_S: 75,
  PICKS: 3,
  PICK_DATA: 6,
  MISS_DATA: 3,
  AUTO: { singular_sensor: 1 } as Inventory,
  /** Seconds a probe needs for one unit of data: inner, outer. */
  DATA_S: [8, 20],
  /** Inner probes last about this long at mean distortion (s). */
  INNER_LIFE: 700,
} as const;
