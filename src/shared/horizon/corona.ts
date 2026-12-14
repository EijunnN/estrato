import { EN_FAULTS, EN_PARTS } from "../i18n/catalog/en/campaign/horizon/corona";
import { localize, localizeText } from "../i18n/localize";
import { t } from "../i18n/t";
import type { Inventory } from "../net/protocol";

/** Corona de Horizonte: six 60° sectors of a ring that faces the singularity. Each is built part by part. */
export const SECTORS = 6;
export const PARTS = {
  spine: {
    name: "Espina de servicio y ancla",
    max: 1,
    cost: { orbital_alloy: 20, heavy_frame: 12, field_stabilizer: 2 },
  },
  arc: { name: "Arco colector", max: 3, cost: { collector_core: 2, orbital_alloy: 12, superconductor: 8 } },
  lens: { name: "Lente de confinamiento", max: 1, cost: { gravity_lens: 4, singular_sensor: 2, void_matrix: 4 } },
  radiator: { name: "Radiador", max: 3, cost: { orbital_alloy: 8, coolant: 12, heavy_frame: 4 } },
  converter: { name: "Convertidor", max: 1, cost: { quantum_core: 4, superconductor: 12, dark_core: 2 } },
  transmitter: { name: "Transmisor", max: 2, cost: { singular_sensor: 2, quantum_cpu: 8, orbital_alloy: 8 } },
} satisfies Record<string, { name: string; max: number; cost: Inventory }>;
localize("parts", PARTS, { en: EN_PARTS }, ["name"]);
export type Part = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as Part[];
export const isPart = (k: unknown): k is Part => typeof k === "string" && Object.hasOwn(PARTS, k);
export type Fault = "thermal" | "unstable" | "starved";
export const FAULTS: Record<Fault, string> = localizeText(
  "faults",
  {
    thermal: "Parada térmica: el calor superó el límite. Recupera la refrigeración y reinicia por debajo del 60 %.",
    unstable:
      "Desincronizado: el sector perdió estabilidad. Añade anclas en la base o espera a que baje la distorsión.",
    starved: "Sin reserva: el flujo no cubría los auxiliares y el acumulador se vació. Carga el acumulador y reinicia.",
  },
  { en: EN_FAULTS },
);
export interface Sector extends Record<Part, number> {
  on: boolean;
  /** The cooling loop is open (closing it is how a crew tests a thermal stop). */
  cool: boolean;
  fault?: Fault;
  /** Temperature as a share of the limit (100: stop), damage 0..1, seconds running without a stop. */
  heat: number;
  wear: number;
  up: number;
  /** Captured and net electric power in the last step (MW). */
  gross: number;
  net: number;
}
export const freshSector = (): Sector => ({
  ...{ spine: 0, arc: 0, lens: 0, radiator: 0, converter: 0, transmitter: 0 },
  ...{ on: false, cool: true, heat: 0, wear: 0, up: 0, gross: 0, net: 0 },
});
/** Why `part` cannot be added to the sector yet (the order a sector is raised in), or nothing. */
export function blocked(s: Sector, part: Part) {
  if (s[part] >= PARTS[part].max) return t("horizon.partMax");
  if (part !== "spine" && !s.spine) return t("horizon.partNeedSpine");
  if ((part === "converter" || part === "transmitter") && !s.arc) return t("horizon.partNeedArc");
}
/** Why a level of `part` cannot be taken off, or nothing. */
export function pinned(s: Sector, part: Part) {
  if (!s[part]) return t("horizon.pinNothing");
  if (s.on) return t("horizon.pinRunning");
  if (part === "spine" && PART_IDS.some((p) => p !== "spine" && s[p])) return t("horizon.pinSpine");
  if (part === "arc" && s.arc === 1 && (s.converter || s.transmitter)) return t("horizon.pinArc");
}
/** Megawatts and megajoules of the crown (see README for the worked example). */
export const POWER = {
  ...{ ARC: 30, LENS: 1.4, CONV: 0.78, AUX: 4, AUX_ARC: 2, AUX_LENS: 3 },
  /** Each radiator level sheds RAD MW; the structure PASSIVE; THERMAL MJ raise the temperature one point. */
  ...{ RAD: 12, PASSIVE: 2, THERMAL: 6, TRIP: 100, DERATE: 80, RESTART: 60 },
  ...{ START_MJ: 150, BUFFER: 4000, BUFFER_CONV: 2000, MIN_STAB: 0.42 },
  /** Transmitters and receivers (MW each) and what survives the trip. */
  ...{ TX: 60, RX_ORBIT: 40, RX_GROUND: 50, ETA_ORBIT: 0.92, ETA_GROUND: 0.85, JOB_S: 40 },
} as const;
export const bufferCap = (sectors: Sector[]) =>
  POWER.BUFFER + POWER.BUFFER_CONV * sectors.filter((s) => s.converter).length;
export const txCap = (sectors: Sector[]) => POWER.TX * sectors.reduce((n, s) => n + (s.spine ? s.transmitter : 0), 0);
/** How steady a sector is, 0..1: its own spine, the base's anchors (up to 3) and what the singularity leaves. */
export const sectorStab = (s: Sector, anchors: number, stability: number) =>
  Math.min(1, 0.3 * s.spine + 0.12 * Math.min(3, anchors) + 0.45 * stability);
const stop = (s: Sector, fault: Fault) => {
  Object.assign(s, { on: false, fault, up: 0, gross: 0, net: 0 });
  if (fault === "thermal") s.wear = Math.min(1, s.wear + 0.04);
  return { gross: 0, aux: 0, heat: 0, net: 0 };
};
const shed = (s: Sector) => (s.cool ? POWER.RAD * s.radiator : 0) + POWER.PASSIVE;
/**
 * `dt` seconds of one sector. `flux`: the disc's offer (sim.ts); `roomMJ`: what the accumulator can still take;
 * `bufferMJ`: what it holds. Returns megawatts: captured, spent on auxiliaries, lost as heat, and net electric
 * (negative: the auxiliaries are drawing on the accumulator). gross = aux + net + heat, always.
 */
export function sectorStep(s: Sector, flux: number, stab: number, dt: number, roomMJ: number, bufferMJ: number) {
  if (!s.on) {
    Object.assign(s, { gross: 0, net: 0, up: 0, heat: Math.max(0, s.heat - (shed(s) * dt) / POWER.THERMAL) });
    return { gross: 0, aux: 0, heat: 0, net: 0 };
  }
  if (stab < POWER.MIN_STAB) return stop(s, "unstable");
  const hot = s.heat < POWER.DERATE ? 1 : 1 - (0.6 * (s.heat - POWER.DERATE)) / (POWER.TRIP - POWER.DERATE);
  let gross = POWER.ARC * s.arc * flux * (s.lens ? POWER.LENS : 1) * (1 - 0.5 * s.wear) * hot;
  const aux = POWER.AUX + POWER.AUX_ARC * s.arc + (s.lens ? POWER.AUX_LENS : 0);
  let net = gross * POWER.CONV - aux;
  if (net > 0) {
    const take = Math.min(net, Math.max(0, roomMJ) / dt); // a full accumulator throttles the collectors
    gross *= (take + aux) / (net + aux);
    net = take;
  } else if (bufferMJ < -net * dt) return stop(s, "starved");
  const heat = gross * (1 - POWER.CONV);
  s.heat = Math.max(0, s.heat + ((heat - shed(s)) * dt) / POWER.THERMAL);
  if (s.heat >= POWER.TRIP) return stop(s, "thermal");
  Object.assign(s, { gross, net, up: s.up + dt });
  return { gross, aux, heat, net };
}

/** Where the ring hangs in the deep region (m): its plane faces the base, the singularity shows through it. */
export const RING = { R: 150, Y: 30, Z: -230 } as const;
/** The middle of sector `i` on the ring, and the angle it sits at (0 at the bottom, the one nearest the base). */
export function sectorPoint(i: number, r: number = RING.R) {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / SECTORS;
  return { x: Math.cos(a) * r, y: RING.Y + Math.sin(a) * r, z: RING.Z, a };
}
/** Which sector a suit is working on: within 34 m of the ring, in that sector's slice. Else -1. */
export function sectorAt(p: { x: number; y: number; z: number }) {
  const [dx, dy] = [p.x, p.y - RING.Y];
  if (Math.hypot(Math.hypot(dx, dy) - RING.R, p.z - RING.Z) > 34) return -1;
  const turn = (Math.atan2(dy, dx) + Math.PI / 2) / ((Math.PI * 2) / SECTORS);
  return ((Math.round(turn) % SECTORS) + SECTORS) % SECTORS;
}
/** A part is aligned when the assembler has turned it to the sector's own bearing (12 steps of 30°). */
export const bearing = (sector: number) => (sector * 2) % 12;
export interface Job {
  sector: number;
  part: Part;
  left: number;
}
/** What flowed in the last step (MW) and how steady the crown is: what the consoles and alerts read. */
export interface Flow {
  gross: number;
  aux: number;
  heat: number;
  net: number;
  orbit: number;
  ground: number;
  loss: number;
}
export interface Grid {
  /** The base's accumulator (MJ), orbital receivers at the station, sectors, drone jobs, per-receiver settings. */
  buffer: number;
  rx: number;
  sectors: Sector[];
  jobs: Job[];
  /** Receiver settings by machine id ("0": the station's): [limit MW, priority 1..3]. */
  set: Record<string, [number, number]>;
  flow: Flow;
}
export const freshGrid = (): Grid => ({
  ...{ buffer: 0, rx: 0, jobs: [], set: {} },
  sectors: Array.from({ length: SECTORS }, freshSector),
  flow: { gross: 0, aux: 0, heat: 0, net: 0, orbit: 0, ground: 0, loss: 0 },
});
export const RX_COST: Inventory = { singular_sensor: 2, superconductor: 8, orbital_alloy: 8 };
export const RX_MAX = 3;
