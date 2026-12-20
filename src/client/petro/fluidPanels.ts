import { diagnosis } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { FLUIDS, type FluidKind } from "../../shared/fluids/kinds";
import { VALVE_STEPS } from "../../shared/fluids/state";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { fieldLabel } from "../../shared/petro/fields";
import { isBigTank, isBurner, isPlant, isWell } from "../../shared/petro/types";
import { coverage, type NetworkStats } from "../../shared/rules/network";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock, rows } from "../holo/pages/machine/common";
import { plantPanel } from "./plantPanel";

const lpm = (litresPerSecond: number) => `${Math.round(litresPerSecond * 60)} L/min`;
const upper = (kind?: FluidKind | null) => (kind ? FLUIDS[kind].upper : t("petro.uiTankEmpty"));
const tint = (kind?: FluidKind | null) => (kind ? FLUIDS[kind].color : "#7d868f");
const fuelOf = (m: MachineState) =>
  (MACHINES[m.type].fluidPorts?.[0]?.accepts ?? []).find((k) => (m.fluids?.[k] ?? 0) > 0.01) ?? m.fluid ?? null;

/** The holo page's headline for a machine of G11: what it does, or what stops it. */
export function petroHeader(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  const why = diagnosis(m);
  const moving = (m.flow ?? 0) !== 0;
  if (isBigTank(m.type)) {
    if (why) return [why.toUpperCase(), C.amber];
    return m.water < 0.5 ? [t("petro.uiTankEmpty"), C.amber] : [t("petro.uiHolds", { fluid: upper(m.fluid) }), C.ok];
  }
  if (isBurner(m.type)) {
    if (m.working) return [t("petro.uiBurning", { fluid: upper(fuelOf(m)) }), C.ok];
    return m.powered ? [t("petro.uiGenIdle"), C.amber] : [(why ?? t("petro.noFuelPipe")).toUpperCase(), C.bad];
  }
  if (MACHINES[m.type].drawKW === 0)
    return moving ? [t("petro.uiPassing", { fluid: upper(m.fluid) }), C.ok] : [t("petro.uiDry"), C.amber];
  if (m.type === "fluid_dock" && m.trainStatus !== "loading" && m.trainStatus !== "unloading")
    return [t("petro.uiDockWait"), C.amber];
  if (m.type === "fuel_station" && !m.recharge) return [t("petro.uiRefuelWait"), C.amber];
  if (m.working) {
    const low = coverage(net) < 1;
    if (m.type === "fluid_dock") return [t(m.trainMode === "unload" ? "petro.uiDockUnload" : "petro.uiDockLoad"), C.ok];
    if (m.type === "fuel_station") return [t("petro.uiRefuel"), C.ok];
    if (isWell(m.type)) return [t("petro.uiPumping"), low ? C.amber : C.ok];
    return [t(low ? "petro.uiRunLow" : "petro.uiRun"), low ? C.amber : C.ok];
  }
  if (!m.powered) return [t(wired ? "petro.uiNoPower" : "petro.uiNoCable"), C.bad];
  return [(why ?? t("petro.uiRun")).toUpperCase(), C.amber];
}

/** A level: what is in it, how much, and how fast it moves. */
function gauge(c: HoloContext, m: MachineState, kind: FluidKind | null, held: number, cap: number, y: number) {
  const { ui } = c;
  if (kind) ui.region(`fluid:${kind}`, 36, y - 8, 596, 40);
  label(ui, upper(kind), 36, y);
  ui.bar(36, y + 12, 596, 22, held / cap, tint(kind));
  ui.text(`${Math.floor(held).toLocaleString("es")} / ${cap.toLocaleString("es")} L`, 36, y + 62, {
    size: 24,
    bold: true,
  });
  ui.text(lpm(m.flow ?? 0), 632, y + 62, { size: 18, bold: true, align: "right", color: tint(kind) });
}

function tank(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const def = MACHINES[m.type];
  gauge(c, m, m.fluid ?? m.lock ?? null, m.water, def.tank, 250);
  const band = m.alarm ? t("petro.uiAlarm", { low: m.alarm[0] * 100, high: m.alarm[1] * 100 }) : t("petro.uiAlarmOff");
  rows(
    c,
    [
      [t("petro.lockedTo", { fluid: "" }).trim(), m.lock ? FLUIDS[m.lock].name : t("petro.uiFree")],
      [band, diagnosis(m) ?? "—", m.alarm && diagnosis(m) ? C.bad : C.dim],
      [t("plantUi.rowPipes"), `${c.pipesOf(m.id).length} / ${def.pipeLinks}`],
    ],
    356,
  );
  const held = m.fluid ?? null;
  if (m.lock) ui.button("petro:lock:none", t("petro.uiUnlock"), 36, 446, 292, 34, true, C.amber, 14);
  else
    ui.button(
      `petro:lock:${held ?? ""}`,
      t("petro.uiLock", { fluid: upper(held) }),
      36,
      446,
      292,
      34,
      !!held,
      tint(held),
      14,
    );
  ui.button(
    m.alarm ? "petro:alarm:0:100" : "petro:alarm:10:90",
    m.alarm ? t("petro.uiAlarmOff") : t("petro.uiAlarm", { low: 10, high: 90 }),
    340,
    446,
    292,
    34,
    true,
    C.cyan,
    14,
  );
  ui.button("op:drain", t("petro.uiDrain"), 36, 492, 596, 40, m.water > 0.05, C.bad, 14);
  ui.button("petro:net", t("petro.netTitle"), 36, 544, 596, 40, c.pipesOf(m.id).length > 0, C.cyan, 15);
}

function well(c: HoloContext, m: MachineState, net: NetworkStats) {
  const def = MACHINES[m.type];
  gauge(c, m, "crude", m.water, def.capacity, 250);
  const rich = m.rich ?? 1;
  rows(
    c,
    [
      [t("petro.uiField"), fieldLabel(rich, def.onOil === "sea")],
      [t("petro.uiNominal"), lpm(def.rate * rich)],
      [t("petro.uiFlow"), lpm(Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow)))],
    ],
    356,
  );
  powerBlock(c, m, net, 470);
}

function burner(c: HoloContext, m: MachineState, net: NetworkStats) {
  const def = MACHINES[m.type];
  const fuel = fuelOf(m);
  gauge(c, m, fuel, fuel ? (m.fluids?.[fuel] ?? 0) : 0, def.tank, 250);
  const use = fuel ? (def.outputKW / 1000 / def.fuelEfficiency / FLUIDS[fuel].mj) * m.load : 0;
  const list: Array<[string, string, string?]> = [
    [t("petro.uiOutput"), `${Math.round(m.load * def.outputKW)} / ${def.outputKW} kW`],
    [t("petro.uiBurnRate"), fuel ? lpm(def.outputKW / 1000 / def.fuelEfficiency / FLUIDS[fuel].mj) : "—"],
    [t("petro.uiFlow"), lpm(use)],
  ];
  if (def.rate > 0) {
    const water = m.fluids?.water ?? 0;
    list.push([t("petro.uiCooling"), `${Math.floor(water)} L · ${lpm(def.rate)}`, water < 1 ? C.bad : C.text]);
  }
  rows(c, list, 356);
  powerBlock(c, m, net, 500);
}

function fitting(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES[m.type];
  const lift = def.links?.[0]?.lift;
  const cap = def.links?.[0]?.cap;
  const note: Partial<Record<MachineState["type"], string>> = {
    check_valve: t("petro.uiOneWay"),
    fluid_splitter: t("petro.uiPriority"),
    pipe_cross: t("petro.uiCross"),
    pipe_rack: t("petro.uiRack"),
  };
  label(ui, upper(m.fluid), 36, 250);
  ui.text(lpm(m.flow ?? 0), 36, 296, { size: 34, bold: true, color: tint(m.fluid) });
  const list: Array<[string, string]> = [[t("plantUi.rowPipes"), `${c.pipesOf(m.id).length} / ${def.pipeLinks}`]];
  if (cap) list.push([t("petro.uiNominal"), lpm(cap)]);
  if (lift) list.push([t("petro.uiPressure"), `${lift} m`]);
  rows(c, list, 340);
  const text = note[m.type];
  if (text) ui.wrap(text, 36, 440, 596, 22, { size: 16, color: C.dim });
  if (m.type === "flow_valve") {
    label(ui, t("petro.uiLimit"), 36, 440);
    const steps: Array<number | null> = [...VALVE_STEPS, null];
    steps.forEach((step, i) => {
      const on = (m.limit ?? null) === step;
      const [x, y] = [36 + (i % 5) * 120, 452 + Math.floor(i / 5) * 40];
      ui.button(
        `petro:limit:${step ?? 0}`,
        step ? String(step) : t("petro.uiOpen"),
        x,
        y,
        114,
        34,
        !on,
        on ? C.ok : C.cyan,
        14,
      );
    });
  }
  if (def.drawKW > 0) powerBlock(c, m, net, 540);
  else ui.button("petro:net", t("petro.netTitle"), 36, 560, 596, 40, c.pipesOf(m.id).length > 0, C.cyan, 15);
}

/** The left column of every machine of G11. */
export function petroPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  if (isPlant(m.type)) return plantPanel(c, m, net);
  if (isBigTank(m.type)) return tank(c, m);
  if (isWell(m.type)) return well(c, m, net);
  if (isBurner(m.type)) return burner(c, m, net);
  if (m.type === "fluid_dock" || m.type === "fuel_station") {
    const kind = m.type === "fluid_dock" ? (m.fluid ?? null) : fuelOf(m);
    const held = m.type === "fluid_dock" ? m.water : kind ? (m.fluids?.[kind] ?? 0) : 0;
    gauge(c, m, kind, held, MACHINES[m.type].tank, 250);
    c.ui.wrap(MACHINES[m.type].name, 36, 372, 596, 22, { size: 15, color: C.dim });
    return powerBlock(c, m, net, 430);
  }
  fitting(c, m, net);
}
