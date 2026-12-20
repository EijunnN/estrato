import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { isPetro } from "../../shared/petro/types";
import { FLUIDS } from "../../shared/refining/fluids";
import { wasteFull } from "../../shared/refining/machines";
import { coverage, type NetworkStats } from "../../shared/rules/network";
import { cycleOf, extraFull, fluidShort, missing } from "../../shared/rules/production";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock, rows } from "../holo/pages/machine/common";
import { petroHeader, petroPanel } from "../petro/fluidPanels";
import { pipeRows } from "../petro/networkPage";

export { pipeRows };

import { rate } from "./refiningFaces";

const NONE = "#7d868f";
const color = (m: MachineState) => (m.fluid ? FLUIDS[m.fluid].color : NONE);
const pipeFlow = (c: HoloContext, m: MachineState) => Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));

/** The holo page's headline for a refining machine: what it does or what stops it. */
export function refiningHeader(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  if (isPetro(m.type)) return petroHeader(m, net, wired);
  if (m.type === "fluid_tank") {
    if (!m.fluid || m.water < 0.05) return [t("plantUi.tankEmpty"), C.amber];
    const flow = m.flow ?? 0;
    const full = m.water >= MACHINES.fluid_tank.tank - 0.5;
    const still = Math.abs(flow) < 0.05 ? (full ? t("plantUi.tankFull") : t("plantUi.tankIdle")) : rate(flow);
    return [`${FLUIDS[m.fluid].upper} · ${still}`, C.ok];
  }
  if (m.type === "reactor") {
    if (wasteFull(m) && !m.working) return [t("plantUi.wasteFullHead"), C.amber];
    if (m.working) return [t("plantUi.fissionHead"), C.ok];
    if (m.powered) return [t("plantUi.standbyHead"), C.amber];
    return m.water < 0.05 ? [t("plantUi.noCoolantHead"), C.bad] : [t("plantUi.noRodsHead"), C.bad];
  }
  const refinery = m.type === "refinery";
  if (m.working) {
    if (coverage(net) < 1) return [t(refinery ? "plantUi.refiningLow" : "plantUi.capturingLow"), C.amber];
    return [t(refinery ? "plantUi.refiningHead" : "plantUi.capturingHead"), C.ok];
  }
  if (!m.powered) return [wired ? t("plantUi.gridDead") : t("plantUi.noCable"), C.bad];
  if (m.type === "gas_collector") return [t("plantUi.gasTankFull"), C.amber];
  const c = cycleOf(m);
  if (!c) return [t("plantUi.noRecipeHead"), C.amber];
  const lack = missing(m, c);
  if (lack) return [t("plantUi.lacksItem", { what: ITEMS[lack].short.toUpperCase() }), C.amber];
  if (fluidShort(m, c) && c.fluid) return [t("plantUi.lacksPipe", { fluid: FLUIDS[c.fluid[0]].upper }), C.amber];
  return extraFull(m, c) ? [t("plantUi.extraFullHead"), C.amber] : [t("plantUi.outFullHead"), C.amber];
}

/** The left column of anything that holds or moves a fluid: the first tank, the gas collector, every G11 machine. */
export function fluidPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  if (m.type === "fluid_tank") tankPanel(c, m);
  else if (m.type === "gas_collector") collectorPanel(c, m, net);
  else petroPanel(c, m, net);
}

/** Fluid tank: what it holds and how fast it fills or empties, and the button that pours it out. */
export function tankPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const def = MACHINES.fluid_tank;
  const kind = m.fluid ? FLUIDS[m.fluid] : null;
  label(ui, t("plantUi.fluidLabel", { name: kind ? kind.upper : t("plantUi.fluidNone") }), 36, 250);
  ui.bar(36, 278, 596, 26, m.water / def.tank, color(m));
  ui.text(`${Math.floor(m.water)} / ${def.tank} L`, 36, 336, { size: 26, bold: true });
  ui.text(rate(m.flow ?? 0), 632, 336, { size: 20, bold: true, align: "right", color: kind ? kind.color : C.dim });
  const flow = m.flow ?? 0;
  rows(
    c,
    [
      [
        t("plantUi.rowContents"),
        kind ? `${kind.name} · ${Math.round((m.water / def.tank) * 100)} %` : t("plantUi.emptyTakes"),
      ],
      [
        t("plantUi.rowNow"),
        flow > 0.01 ? t("plantUi.filling") : flow < -0.01 ? t("plantUi.sharing") : t("plantUi.resting"),
      ],
      [t("plantUi.rowPipes"), `${c.pipesOf(m.id).length} / ${def.pipeLinks}`],
    ],
    390,
  );
  ui.wrap(t("plantUi.tankNote"), 36, 492, 596, 20, {
    size: 14,
    color: C.dim,
  });
  ui.button("op:drain", t("plantUi.drainTank"), 36, 540, 596, 52, m.water > 0.05, C.bad);
}

/** Gas collector: its gas buffer, how fast it captures with the power it gets, what it sends, and its network. */
export function collectorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.gas_collector;
  label(ui, t("plantUi.gasTankLabel", { n: Math.floor(m.water), cap: def.capacity }), 36, 250);
  ui.bar(36, 278, 596, 26, m.water / def.capacity, m.water >= def.capacity - 0.5 ? C.amber : FLUIDS.gas.color);
  ui.text(t("plantUi.gasReady", { n: m.water.toFixed(1) }), 36, 326, { size: 20, bold: true });
  const lpm = m.working ? Math.round(def.rate * 60 * coverage(net) * speedMult(m)) : 0;
  ui.text(`${lpm} L/min`, 632, 326, { size: 18, align: "right", color: C.dim });
  powerBlock(c, m, net, 374);
  rows(
    c,
    [
      [t("plantUi.captureFull"), `${def.rate * 60 * speedMult(m)} L/min`],
      [t("plantUi.sendingPipe"), `${Math.round(pipeFlow(c, m) * 60)} L/min`],
    ],
    480,
  );
}
