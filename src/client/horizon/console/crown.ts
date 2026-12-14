import {
  bufferCap,
  FAULTS,
  PART_IDS,
  PARTS,
  POWER,
  RX_COST,
  RX_MAX,
  SECTORS,
  sectorStab,
  txCap,
} from "../../../shared/horizon/corona";
import { stability } from "../../../shared/horizon/deep";
import type { HorizonCommand } from "../../../shared/horizon/model";
import { reading } from "../../../shared/horizon/sim";
import type { Ctx, Page } from "./Console";
import { clock, meter, pct } from "./svg";
import { bill } from "./trip";

type Order = Omit<HorizonCommand, "t">;
const mw = (v: number) => `${v.toFixed(1)} MW`;

/** The ring seen from the base: each sector by what it has and what it is doing, the accumulator in the middle. */
function ring(c: Ctx, sel: number) {
  const g = c.h.grid;
  let out = '<svg viewBox="0 0 300 300">';
  g.sectors.forEach((s, i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / SECTORS; // sector 1 at the bottom, like the real ring
    const p = (r: number, da: number) =>
      `${(150 + Math.cos(a + da) * r).toFixed(1)} ${(150 + Math.sin(a + da) * r).toFixed(1)}`;
    const state = !s.spine ? "none" : s.on ? "on" : s.fault ? "fault" : "idle";
    out += `<path class="hz-sector ${state}${i === sel ? " sel" : ""}" d="M${p(118, -0.47)}A118 118 0 0 1 ${p(118, 0.47)}"/>`;
    if (s.arc)
      out += `<path class="hz-arcs ${state}" stroke-width="${2 + s.arc * 2}" d="M${p(104, -0.42)}A104 104 0 0 1 ${p(104, 0.42)}"/>`;
    if (s.spine)
      out += `<path class="hz-heat" stroke-dasharray="${(Math.min(1, s.heat / 100) * 82).toFixed(0)} 200" d="M${p(131, -0.4)}A131 131 0 0 1 ${p(131, 0.4)}"/>`;
    out += `<text class="hz-cap" x="${(150 + Math.cos(a) * 84).toFixed(0)}" y="${(154 + Math.sin(a) * 84).toFixed(0)}" text-anchor="middle">S${i + 1}${s.on ? ` · ${Math.round(s.net)}` : ""}</text>`;
  });
  const cap = bufferCap(g.sectors);
  return `${out}<circle class="hz-core" cx="150" cy="150" r="${(8 + 30 * (g.buffer / cap)).toFixed(1)}"/><text x="150" y="206" text-anchor="middle">${Math.round(g.buffer)} / ${cap} MJ</text></svg>`;
}

/** G8.3: the crown's sectors, its power and heat, the receivers, and what the operator can do about each. */
export function crownPage(c: Ctx, sel: number): Page {
  const { h } = c;
  const g = h.grid;
  const f = g.flow;
  const s = g.sectors[sel]!;
  const r = reading(c.seed, c.t);
  const anchors = h.base.filter((b) => b.kind === "anchor").length;
  const stab = sectorStab(s, anchors, r.stability);
  const away = c.zone !== "ground" || c.free;
  const parts = PART_IDS.map((p) => `${PARTS[p].name.split(" ")[0]} <b>${s[p]}/${PARTS[p].max}</b>`).join("　");
  const state = !s.spine
    ? "Sin construir"
    : s.on
      ? `En marcha · ${clock(s.up)}`
      : s.fault
        ? '<b class="bad">EN PARADA</b>'
        : "Detenido";
  const missing = PART_IDS.find(
    (p) => s[p] < PARTS[p].max && (p === "spine" || s.spine) && !g.jobs.some((j) => j.sector === sel && j.part === p),
  );
  const side =
    `<h4>RED · FLUJO ${pct(r.flux)}　ESTABILIDAD BASE ${pct(stability(h.base, r))}</h4>` +
    meter("BRUTA", f.gross / (POWER.ARC * 3 * POWER.LENS * SECTORS), mw(f.gross), "amber") +
    meter("AUXILIARES", f.aux / 80, mw(f.aux), "cyan") +
    meter("CALOR", f.heat / 200, mw(f.heat), "red") +
    meter("NETA", Math.max(0, f.net) / 520, mw(f.net), "mint") +
    meter("A ÓRBITA", f.orbit / (POWER.RX_ORBIT * RX_MAX), `${mw(f.orbit)} · ${g.rx} rec.`, "cyan") +
    meter(
      "A SUPERFICIE",
      f.ground / Math.max(50, c.receivers.length * POWER.RX_GROUND),
      `${mw(f.ground)} · ${c.receivers.length} rec.`,
      "cyan",
    ) +
    `<p class="dim">Pérdidas del haz ${mw(f.loss)} · transmisores ${txCap(g.sectors)} MW</p>` +
    `<h4>SECTOR ${sel + 1} · ${state}</h4><p>${parts}</p>` +
    meter("TEMPERATURA", s.heat / 100, `${Math.round(s.heat)} %`, s.heat > POWER.DERATE ? "red" : "amber") +
    meter(
      "ESTABILIDAD",
      stab,
      stab < POWER.MIN_STAB ? "INSUFICIENTE" : pct(stab),
      stab < POWER.MIN_STAB ? "red" : "mint",
    ) +
    `<p>Refrigeración ${s.cool ? '<span class="ok">abierta</span>' : '<span class="bad">CERRADA</span>'}　Daños ${pct(s.wear)}${s.on ? `　Bruta ${mw(s.gross)} → neta ${mw(s.net)}` : ""}</p>` +
    (s.fault && !s.on ? `<p class="bad">${FAULTS[s.fault]}</p>` : "") +
    (g.jobs.length
      ? `<p class="dim">Drones: ${g.jobs.map((j) => `S${j.sector + 1} ${PARTS[j.part].name} ${Math.ceil(j.left)} s`).join(" · ")}</p>`
      : "") +
    c.receivers
      .map(
        (q) =>
          `<p class="dim">Receptor #${q.id}: ${(q.kw / 1000).toFixed(1)} MW · límite ${g.set[String(q.id)]?.[0] ?? POWER.RX_GROUND} MW · prioridad ${g.set[String(q.id)]?.[1] ?? 2}</p>`,
      )
      .join("");
  const actions: [string, Order][] = [];
  if (away && s.spine) {
    actions.push([
      s.on ? "Parada segura del sector" : `Arrancar sector · ${POWER.START_MJ} MJ`,
      { op: s.on ? "stop" : "start", index: sel },
    ]);
    actions.push([
      s.cool ? "Cerrar circuito de refrigeración" : "Abrir circuito de refrigeración",
      { op: "cool", index: sel },
    ]);
  }
  if (away) {
    actions.push([
      `Cargar acumulador · 1 Celda de fusión (${h.store.fusion_cell ?? 0}) · +1440 MJ`,
      { op: "charge", item: "fusion_cell" },
    ]);
    if (missing)
      actions.push([
        `Drones: montar ${PARTS[missing].name} en S${sel + 1}`,
        { op: "queue", index: sel, kind: missing },
      ]);
    if (s.wear > 0)
      actions.push([
        `Reparar S${sel + 1} en EVA · ${Math.ceil(s.wear * 10) * 2} Aleación orbital`,
        { op: "repair", index: sel },
      ]);
  }
  if (g.rx < RX_MAX && (c.zone === "station" || c.free))
    actions.push([`Montar receptor orbital ${g.rx + 1}/${RX_MAX}`, { op: "rx" }]);
  const mine = c.receivers[0];
  if (mine) {
    const [limit, prio] = g.set[String(mine.id)] ?? [POWER.RX_GROUND, 2];
    actions.push([
      `Receptor #${mine.id}: límite ${limit === 50 ? 25 : limit === 25 ? 10 : 50} MW`,
      { op: "rxset", index: mine.id, x: limit === 50 ? 25 : limit === 25 ? 10 : 50, y: prio },
    ]);
    actions.push([
      `Receptor #${mine.id}: prioridad ${(prio % 3) + 1}`,
      { op: "rxset", index: mine.id, x: limit, y: (prio % 3) + 1 },
    ]);
  }
  const need = missing
    ? `<p class="dim">Siguiente pieza de S${sel + 1}: ${PARTS[missing].name} · ${bill(PARTS[missing].cost, h.store, c.free)}</p>`
    : "";
  const rx = g.rx < RX_MAX ? `<p class="dim">Receptor orbital: ${bill(RX_COST, c.stock, c.free)}</p>` : "";
  return {
    title: "Corona",
    body: `<div class="hz-cols"><div>${ring(c, sel)}${need}${rx}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: "W S · elegir sector　Montaje manual: EVA junto al anillo",
    rows: SECTORS,
  };
}
