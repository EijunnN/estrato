import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { FLUIDS } from "../../shared/refining/fluids";
import { wasteFull } from "../../shared/refining/machines";
import { coverage, type NetworkStats } from "../../shared/rules/network";
import { cycleOf, extraFull, fluidShort, missing } from "../../shared/rules/production";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock, rows } from "../holo/pages/machine/common";
import { rate } from "./refiningFaces";

const NONE = "#7d868f";
const color = (m: MachineState) => (m.fluid ? FLUIDS[m.fluid].color : NONE);
const pipeFlow = (c: HoloContext, m: MachineState) => Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));

/** The holo page's headline for a refining machine: what it does or what stops it. */
export function refiningHeader(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  if (m.type === "fluid_tank") {
    if (!m.fluid || m.water < 0.05) return ["TANQUE VACÍO · ESPERA FLUIDO", C.amber];
    const flow = m.flow ?? 0;
    const full = m.water >= MACHINES.fluid_tank.tank - 0.5;
    const still = Math.abs(flow) < 0.05 ? (full ? "LLENO" : "EN REPOSO") : rate(flow);
    return [`${FLUIDS[m.fluid].upper} · ${still}`, C.ok];
  }
  if (m.type === "reactor") {
    if (wasteFull(m) && !m.working) return ["RESIDUOS LLENOS · RETÍRALOS", C.amber];
    if (m.working) return ["FISIÓN · GENERANDO", C.ok];
    if (m.powered) return ["EN ESPERA · SIN CONSUMO", C.amber];
    return m.water < 0.05 ? ["SIN REFRIGERACIÓN · TIENDE AGUA", C.bad] : ["SIN BARRAS DE COMBUSTIBLE", C.bad];
  }
  const verb = m.type === "refinery" ? "REFINANDO" : "CAPTANDO GAS";
  if (m.working) return coverage(net) < 1 ? [`${verb} · POTENCIA BAJA`, C.amber] : [verb, C.ok];
  if (!m.powered) return [wired ? "RED SIN ENERGÍA" : "SIN CABLE", C.bad];
  if (m.type === "gas_collector") return ["DEPÓSITO LLENO · SIN SALIDA", C.amber];
  const c = cycleOf(m);
  if (!c) return ["SIN RECETA · ELIGE UNA", C.amber];
  const lack = missing(m, c);
  if (lack) return [`FALTA ${ITEMS[lack].short.toUpperCase()}`, C.amber];
  if (fluidShort(m, c) && c.fluid) return [`FALTA ${FLUIDS[c.fluid[0]].upper} · TIENDE TUBERÍA`, C.amber];
  return extraFull(m, c) ? ["SALIDA SECUNDARIA LLENA", C.amber] : ["SALIDA LLENA · RECÓGELA", C.amber];
}

/** Fluid tank: what it holds and how fast it fills or empties, and the button that pours it out. */
export function tankPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const def = MACHINES.fluid_tank;
  const kind = m.fluid ? FLUIDS[m.fluid] : null;
  label(ui, `FLUIDO · ${kind ? kind.upper : "NINGUNO"}`, 36, 250);
  ui.bar(36, 278, 596, 26, m.water / def.tank, color(m));
  ui.text(`${Math.floor(m.water)} / ${def.tank} L`, 36, 336, { size: 26, bold: true });
  ui.text(rate(m.flow ?? 0), 632, 336, { size: 20, bold: true, align: "right", color: kind ? kind.color : C.dim });
  const flow = m.flow ?? 0;
  rows(
    c,
    [
      [
        "Contenido",
        kind ? `${kind.name} · ${Math.round((m.water / def.tank) * 100)} %` : "vacío · toma el primer fluido",
      ],
      ["Ahora", flow > 0.01 ? "llenándose con lo que sobra" : flow < -0.01 ? "repartiendo a la red" : "en reposo"],
      ["Tuberías", `${c.pipesOf(m.id).length} / ${def.pipeLinks}`],
    ],
    390,
  );
  ui.wrap("Un tanque guarda un solo fluido. Vacíalo para cambiarlo de agua a gas.", 36, 492, 596, 20, {
    size: 14,
    color: C.dim,
  });
  ui.button("op:drain", "VACIAR TANQUE", 36, 540, 596, 52, m.water > 0.05, C.bad);
}

/** Gas collector: its gas buffer, how fast it captures with the power it gets, what it sends, and its network. */
export function collectorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.gas_collector;
  label(ui, `DEPÓSITO DE GAS · ${Math.floor(m.water)} / ${def.capacity} L`, 36, 250);
  ui.bar(36, 278, 596, 26, m.water / def.capacity, m.water >= def.capacity - 0.5 ? C.amber : FLUIDS.gas.color);
  ui.text(`${m.water.toFixed(1)} L de gas listo`, 36, 326, { size: 20, bold: true });
  const lpm = m.working ? Math.round(def.rate * 60 * coverage(net) * speedMult(m)) : 0;
  ui.text(`${lpm} L/min`, 632, 326, { size: 18, align: "right", color: C.dim });
  powerBlock(c, m, net, 374);
  rows(
    c,
    [
      ["Captación a plena potencia", `${def.rate * 60 * speedMult(m)} L/min`],
      ["Enviando por tubería", `${Math.round(pipeFlow(c, m) * 60)} L/min`],
    ],
    480,
  );
}
