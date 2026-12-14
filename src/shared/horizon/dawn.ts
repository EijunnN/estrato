import { bufferCap, SECTORS } from "./corona";
import type { HState } from "./model";

/** Primer amanecer: what the crown must prove before it can be commissioned, and how the event runs. */
export const DAWN = {
  /** Seconds of the sequence; of running without a stop for a sector to count as synchronised. */
  ...{ S: 54, SYNC_S: 60 },
  /** Cooling: every running sector under COOL_MAX % for COOL_S seconds. Delivery: FLOW_MW used for FLOW_S. */
  ...{ COOL_S: 60, COOL_MAX: 70, FLOW_MW: 20, FLOW_S: 120 },
  ...{ RESERVE: 1500, SHIPMENTS: 3 },
  /** An armed key holds this long; a station nobody is at is covered by AURA after ASSIST_S. */
  ...{ ARM_S: 40, ASSIST_S: 12 },
} as const;
/** The three stations of the commissioning console and the region each is operated from. */
export const ROLES = [
  { name: "Calibración", zone: "deep", where: "la base profunda", line: "dawn_cal" },
  { name: "Potencia", zone: "station", where: "la estación", line: "dawn_pow" },
  { name: "Disipación", zone: "ground", where: "la superficie", line: "dawn_heat" },
] as const;
/** Real figures of the room when the crown lit (kept since G8.1: nothing older was recorded). */
export interface Summary {
  clock: number;
  data: number;
  probesLost: number;
  trips: number;
  freight: number;
  rescues: number;
  deliveredMJ: number;
  peakKW: number;
  arcs: number;
  blocks: number;
  receivers: number;
  crew: string[];
}
export interface Dawn {
  /** Seconds the cooling and the delivery have held without a break. */
  coolS: number;
  flowS: number;
  /** Project clock at which each station's key counts as turned (0: not armed), and who turned it. */
  armed: number[];
  by: string[];
  /** Project clock when the sequence began (0: never), and whether it has finished. */
  at: number;
  done: boolean;
  summary?: Summary;
}
export const freshDawn = (): Dawn => ({ coolS: 0, flowS: 0, armed: [0, 0, 0], by: ["", "", ""], at: 0, done: false });
export interface Req {
  name: string;
  ok: boolean;
  /** Where it stands and, when unmet, why. */
  text: string;
  /** 0..1 for the console's bar. */
  k: number;
}
/** The five requirements, each measured by the server: what is built is not enough, it has to be running. */
export function requirements(h: HState): Req[] {
  const g = h.grid;
  const synced = g.sectors.filter((s) => s.on && s.up >= DAWN.SYNC_S).length;
  const built = g.sectors.filter((s) => s.spine && s.arc && s.converter).length;
  const faults = g.sectors.filter((s) => s.fault && !s.on).length;
  const hot = Math.max(0, ...g.sectors.filter((s) => s.on).map((s) => s.heat));
  const used = g.flow.orbit + g.flow.ground;
  const req = (name: string, k: number, good: string, bad: string): Req => ({
    name,
    ok: k >= 1,
    k: Math.min(1, k),
    text: k >= 1 ? good : bad,
  });
  return [
    req(
      "Sectores sincronizados",
      synced / SECTORS,
      `${SECTORS} de ${SECTORS} en fase`,
      `${synced} de ${SECTORS} · ${built < SECTORS ? `faltan ${SECTORS - built} por construir` : faults ? `${faults} en parada: diagnostica y reinicia` : `cada sector debe llevar ${DAWN.SYNC_S} s en marcha`}`,
    ),
    req(
      "Refrigeración estable",
      synced ? h.dawn.coolS / DAWN.COOL_S : 0,
      `Bajo el ${DAWN.COOL_MAX} % durante ${DAWN.COOL_S} s`,
      !synced
        ? "Sin sectores en marcha"
        : hot >= DAWN.COOL_MAX
          ? `Sector al ${Math.round(hot)} %: añade radiadores o abre el circuito`
          : `${Math.floor(h.dawn.coolS)} de ${DAWN.COOL_S} s estables`,
    ),
    req(
      "Logística automática",
      h.lanes.length ? Math.min(1, h.supplied / DAWN.SHIPMENTS) : 0,
      `${h.supplied} envíos automáticos entregados`,
      h.lanes.length
        ? `${h.supplied} de ${DAWN.SHIPMENTS} envíos entregados en la base`
        : "No hay ninguna ruta de suministro activa",
    ),
    req(
      "Reserva de arranque",
      g.buffer / DAWN.RESERVE,
      `${Math.round(g.buffer)} MJ en el acumulador`,
      `${Math.round(g.buffer)} de ${DAWN.RESERVE} MJ (capacidad ${bufferCap(g.sectors)} MJ)`,
    ),
    req(
      "Entrega neta sostenida",
      h.dawn.flowS / DAWN.FLOW_S,
      `${DAWN.FLOW_MW} MW o más durante ${DAWN.FLOW_S} s`,
      used < DAWN.FLOW_MW
        ? `Las redes usan ${used.toFixed(1)} de ${DAWN.FLOW_MW} MW: conecta receptores y consumo real`
        : `${Math.floor(h.dawn.flowS)} de ${DAWN.FLOW_S} s sostenidos`,
    ),
  ];
}
/** The sequence, by seconds since it began: what happens, and the line AURA says as each beat starts. */
export const BEATS: { t: number; name: string; line?: `dawn_${"go" | "capture" | "link" | "final"}` }[] = [
  { t: 0, name: "Silencio", line: "dawn_go" },
  { t: 9, name: "Anclas, anillos y lentes" },
  { t: 20, name: "Captura de flujo", line: "dawn_capture" },
  { t: 32, name: "Transmisión a la estación" },
  { t: 40, name: "Recepción planetaria", line: "dawn_link" },
  { t: 47, name: "Primer amanecer", line: "dawn_final" },
];
export const beatAt = (t: number) => BEATS.findLastIndex((b) => t >= b.t);
/** How lit the crown is during the sequence, 0..1 (1 from the capture on). */
export const ignition = (t: number) => Math.min(1, Math.max(0, (t - 20) / 10));
