import { ITEMS } from "../../shared/data/items";
import {
  bearing,
  blocked,
  bufferCap,
  type Grid,
  isPart,
  PARTS,
  POWER,
  pinned,
  RING,
  RX_COST,
  RX_MAX,
  SECTORS,
  sectorAt,
} from "../../shared/horizon/corona";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { entries, fits, pay } from "../../shared/orbit/catalog";
import type { Point } from "../../shared/orbit/model";
import type { Ctx } from "./Horizon";

/** Where each built spine holds a suit against the pull (deep.ts drift). */
export const pins = (g: Grid): Point[] =>
  g.sectors.flatMap((s, i) => {
    if (!s.spine) return [];
    const a = -Math.PI / 2 + (i * Math.PI * 2) / SECTORS;
    return [{ x: Math.cos(a) * RING.R, y: RING.Y + Math.sin(a) * RING.R, z: RING.Z }];
  });
const refund = (h: HState, bill: object) => {
  for (const [id, n] of entries(bill)) h.store[id] = (h.store[id] ?? 0) + n;
};

/** Building, running and repairing the crown. Returns why an order was refused. */
export function coronaCommand(c: Ctx, m: HorizonCommand): string | undefined {
  const { h, o, a, free } = c;
  const g = h.grid;
  const away = a.zone !== "ground" || free;
  if (m.op === "rxset") {
    const id = Number.isInteger(m.index) && (m.index as number) >= 0 ? (m.index as number) : -1;
    if (id < 0) return "Receptor desconocido";
    const limit =
      typeof m.x === "number" && Number.isFinite(m.x) ? Math.min(POWER.RX_GROUND, Math.max(0, m.x)) : POWER.RX_GROUND;
    g.set[String(id)] = [limit, Number.isInteger(m.y) ? Math.min(3, Math.max(1, m.y as number)) : 2];
    return;
  }
  if (m.op === "rx") {
    if (a.zone !== "station" && !free) return "Los receptores orbitales se montan desde la estación";
    if (g.rx >= RX_MAX) return `La estación admite ${RX_MAX} receptores`;
    if (!free && !fits(o.stock, RX_COST)) return "Faltan materiales en el almacén orbital";
    if (!free) pay(o.stock, RX_COST);
    g.rx++;
    return;
  }
  if (!away) return "La Corona se opera desde la estación o la base profunda";
  if (m.op === "charge") {
    const item = m.item === "antimatter" ? "antimatter" : "fusion_cell";
    const mj = ITEMS[item].fuelMJ ?? 0;
    if (g.buffer + mj > bufferCap(g.sectors)) return "El acumulador no tiene sitio para esa carga";
    if (!free && (h.store[item] ?? 0) < 1) return `No hay ${ITEMS[item].name} en la base`;
    if (!free) h.store[item] = (h.store[item] ?? 0) - 1;
    g.buffer += mj;
    return;
  }
  const i = m.index;
  const s = Number.isInteger(i) ? g.sectors[i as number] : undefined;
  if (!s) return "Sector desconocido";
  if (m.op === "stop") {
    Object.assign(s, { on: false, up: 0, gross: 0, net: 0 });
    return;
  }
  if (m.op === "cool") {
    s.cool = !s.cool;
    return;
  }
  if (m.op === "start") {
    if (s.on) return "El sector ya está en marcha";
    if (!s.spine || !s.arc || !s.converter) return "Faltan espina, arco colector o convertidor";
    if (s.heat >= POWER.RESTART)
      return `Demasiado caliente: ${Math.round(s.heat)} % (reinicia bajo el ${POWER.RESTART} %)`;
    if (s.wear >= 0.8) return "Daños graves: repara el sector antes de reiniciar";
    if (!free && g.buffer < POWER.START_MJ)
      return `El arranque pide ${POWER.START_MJ} MJ: carga celdas en el acumulador`;
    if (!free) g.buffer -= POWER.START_MJ;
    Object.assign(s, { on: true, up: 0 });
    delete s.fault;
    return;
  }
  if (m.op === "queue") {
    if (!isPart(m.kind)) return "Pieza desconocida";
    if (!h.base.some((b) => b.kind === "bay") && !free) return "El montaje asistido necesita una bahía de drones";
    if (g.jobs.length >= 3) return "Los drones ya tienen tres encargos";
    const queued = g.jobs.filter((j) => j.sector === i && j.part === m.kind).length;
    const why = blocked({ ...s, [m.kind]: s[m.kind] + queued }, m.kind);
    if (why) return why;
    if (!free && !fits(h.store, PARTS[m.kind].cost)) return "Faltan materiales en la base";
    if (!free) pay(h.store, PARTS[m.kind].cost);
    g.jobs.push({ sector: i as number, part: m.kind, left: POWER.JOB_S });
    return;
  }
  if (a.zone !== "deep" || sectorAt(a) !== i) return "Acércate en EVA a ese sector del anillo";
  if (m.op === "repair") {
    const alloy = Math.ceil(s.wear * 10) * 2;
    if (!alloy) return "El sector no tiene daños";
    if (!free && (h.store.orbital_alloy ?? 0) < alloy) return `La reparación pide ${alloy} de aleación orbital`;
    if (!free) h.store.orbital_alloy = (h.store.orbital_alloy ?? 0) - alloy;
    s.wear = 0;
    return;
  }
  if (!isPart(m.kind)) return "Pieza desconocida";
  if (m.op === "strip") {
    const why = pinned(s, m.kind);
    if (why) return why;
    s[m.kind]--;
    if (!free) refund(h, PARTS[m.kind].cost);
    return;
  }
  if (m.op !== "part") return "Orden desconocida";
  const why = blocked(s, m.kind);
  if (why) return why;
  if (m.y !== bearing(i as number)) return "Gira la pieza con R hasta alinearla con el anillo";
  if (!free && !fits(h.store, PARTS[m.kind].cost)) return "Faltan materiales en la base";
  if (!free) pay(h.store, PARTS[m.kind].cost);
  s[m.kind]++;
}

/** The drone bay's queue: one job at a time. A part that can no longer be fitted gives its materials back. */
export function jobsTick(h: HState, dt: number) {
  const job = h.grid.jobs[0];
  if (!job) return;
  job.left = Math.max(0, job.left - dt);
  if (job.left) return;
  h.grid.jobs.shift();
  const s = h.grid.sectors[job.sector]!;
  if (blocked(s, job.part)) refund(h, PARTS[job.part].cost);
  else s[job.part]++;
}
