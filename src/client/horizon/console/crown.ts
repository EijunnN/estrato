import { ITEMS } from "../../../shared/data/items";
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
import { t as tr } from "../../../shared/i18n/t";
import type { Ctx, Page } from "./Console";
import { clock, meter, pct } from "./svg";
import { bill } from "./trip";

type Order = Omit<HorizonCommand, "t">;
const SHORT = {
  spine: "orbitUi.hzPSpine",
  arc: "orbitUi.hzPArc",
  lens: "orbitUi.hzPLens",
  radiator: "orbitUi.hzPRadiator",
  converter: "orbitUi.hzPConverter",
  transmitter: "orbitUi.hzPTransmitter",
} as const;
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
  const parts = PART_IDS.map((p) => `${tr(SHORT[p])} <b>${s[p]}/${PARTS[p].max}</b>`).join("　");
  const state = !s.spine
    ? tr("orbitUi.hzCrNone")
    : s.on
      ? tr("orbitUi.hzCrRun", { t: clock(s.up) })
      : s.fault
        ? `<b class="bad">${tr("orbitUi.hzCrFault")}</b>`
        : tr("orbitUi.hzCrStopped");
  const missing = PART_IDS.find(
    (p) => s[p] < PARTS[p].max && (p === "spine" || s.spine) && !g.jobs.some((j) => j.sector === sel && j.part === p),
  );
  const side =
    `<h4>${tr("orbitUi.hzCrGrid", { a: pct(r.flux), b: pct(stability(h.base, r)) })}</h4>` +
    meter(tr("orbitUi.hzCrGross"), f.gross / (POWER.ARC * 3 * POWER.LENS * SECTORS), mw(f.gross), "amber") +
    meter(tr("orbitUi.hzCrAux"), f.aux / 80, mw(f.aux), "cyan") +
    meter(tr("orbitUi.hzCrHeat"), f.heat / 200, mw(f.heat), "red") +
    meter(tr("orbitUi.hzCrNet"), Math.max(0, f.net) / 520, mw(f.net), "mint") +
    meter(
      tr("orbitUi.hzCrToOrbit"),
      f.orbit / (POWER.RX_ORBIT * RX_MAX),
      tr("orbitUi.hzCrRx", { mw: mw(f.orbit), n: g.rx }),
      "cyan",
    ) +
    meter(
      tr("orbitUi.hzCrToGround"),
      f.ground / Math.max(50, c.receivers.length * POWER.RX_GROUND),
      tr("orbitUi.hzCrRx", { mw: mw(f.ground), n: c.receivers.length }),
      "cyan",
    ) +
    `<p class="dim">${tr("orbitUi.hzCrLoss", { a: mw(f.loss), b: txCap(g.sectors) })}</p>` +
    `<h4>${tr("orbitUi.hzCrSectorHead", { n: sel + 1, state })}</h4><p>${parts}</p>` +
    meter(tr("orbitUi.hzCrTemp"), s.heat / 100, `${Math.round(s.heat)} %`, s.heat > POWER.DERATE ? "red" : "amber") +
    meter(
      tr("orbitUi.hzCrStab"),
      stab,
      stab < POWER.MIN_STAB ? tr("orbitUi.hzCrLow") : pct(stab),
      stab < POWER.MIN_STAB ? "red" : "mint",
    ) +
    `<p>${tr("orbitUi.hzCrCool", {
      state: s.cool
        ? `<span class="ok">${tr("orbitUi.hzCrOpen")}</span>`
        : `<span class="bad">${tr("orbitUi.hzCrClosed")}</span>`,
      pct: pct(s.wear),
    })}${s.on ? tr("orbitUi.hzCrPower", { g: mw(s.gross), n: mw(s.net) }) : ""}</p>` +
    (s.fault && !s.on ? `<p class="bad">${FAULTS[s.fault]}</p>` : "") +
    (g.jobs.length
      ? `<p class="dim">${tr("orbitUi.hzCrDroneJobs", { list: g.jobs.map((j) => `S${j.sector + 1} ${PARTS[j.part].name} ${Math.ceil(j.left)} s`).join(" · ") })}</p>`
      : "") +
    c.receivers
      .map(
        (q) =>
          `<p class="dim">${tr("orbitUi.hzCrRecv", { id: q.id, mw: (q.kw / 1000).toFixed(1), lim: g.set[String(q.id)]?.[0] ?? POWER.RX_GROUND, p: g.set[String(q.id)]?.[1] ?? 2 })}</p>`,
      )
      .join("");
  const actions: [string, Order][] = [];
  if (away && s.spine) {
    actions.push([
      s.on ? tr("orbitUi.hzCrStop") : tr("orbitUi.hzCrStart", { mj: POWER.START_MJ }),
      { op: s.on ? "stop" : "start", index: sel },
    ]);
    actions.push([tr(s.cool ? "orbitUi.hzCrCoolClose" : "orbitUi.hzCrCoolOpen"), { op: "cool", index: sel }]);
  }
  if (away) {
    actions.push([
      tr("orbitUi.hzCrCharge", { item: ITEMS.fusion_cell.name, n: h.store.fusion_cell ?? 0 }),
      { op: "charge", item: "fusion_cell" },
    ]);
    if (missing)
      actions.push([
        tr("orbitUi.hzCrQueue", { part: PARTS[missing].name, n: sel + 1 }),
        { op: "queue", index: sel, kind: missing },
      ]);
    if (s.wear > 0)
      actions.push([
        tr("orbitUi.hzCrRepair", { n: sel + 1, k: Math.ceil(s.wear * 10) * 2, item: ITEMS.orbital_alloy.name }),
        { op: "repair", index: sel },
      ]);
  }
  if (g.rx < RX_MAX && (c.zone === "station" || c.free))
    actions.push([tr("orbitUi.hzCrRxBuild", { a: g.rx + 1, b: RX_MAX }), { op: "rx" }]);
  const mine = c.receivers[0];
  if (mine) {
    const [limit, prio] = g.set[String(mine.id)] ?? [POWER.RX_GROUND, 2];
    actions.push([
      tr("orbitUi.hzCrRxLimit", { id: mine.id, n: limit === 50 ? 25 : limit === 25 ? 10 : 50 }),
      { op: "rxset", index: mine.id, x: limit === 50 ? 25 : limit === 25 ? 10 : 50, y: prio },
    ]);
    actions.push([
      tr("orbitUi.hzCrRxPrio", { id: mine.id, n: (prio % 3) + 1 }),
      { op: "rxset", index: mine.id, x: limit, y: (prio % 3) + 1 },
    ]);
  }
  const need = missing
    ? `<p class="dim">${tr("orbitUi.hzCrNext", { n: sel + 1, part: PARTS[missing].name, bill: bill(PARTS[missing].cost, h.store, c.free) })}</p>`
    : "";
  const rx =
    g.rx < RX_MAX ? `<p class="dim">${tr("orbitUi.hzCrRxCost", { bill: bill(RX_COST, c.stock, c.free) })}</p>` : "";
  return {
    title: tr("orbitUi.hzCrTitle"),
    body: `<div class="hz-cols"><div>${ring(c, sel)}${need}${rx}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: tr("orbitUi.hzCrTip"),
    rows: SECTORS,
  };
}
