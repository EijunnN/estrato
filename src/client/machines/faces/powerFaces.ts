import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { powerText } from "../../../shared/physics/energy";
import type { NetworkStats } from "../../../shared/rules/network";
import type { MachineLook } from "../MachineView";
import { duration, type ScreenFace, type Tone } from "../machineStatus";
import { gridLoad } from "./gridLoad";

const pct = (share: number) => `${Math.round(Math.max(0, Math.min(1, share)) * 100)} %`;

/** Solar panel and battery on their models: the array tilts with the sun it gets, the gauge shows the charge. */
export function powerLook(m: MachineState): MachineLook {
  const def = MACHINES[m.type];
  const fill =
    m.type === "battery" || m.type === "battery_bank"
      ? (m.charge ?? 0) / def.capacity
      : (m.flow ?? 0) / Math.max(1, def.outputKW);
  return { working: m.working, powered: m.powered, fill, load: m.load };
}

const units = (inv: MachineState["fuel"]) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** A generator's display: its state, output in kW, the fuel left and how long it lasts (and the water, if it uses any). */
export function generatorFace(m: MachineState, net?: NetworkStats): ScreenFace {
  const def = MACHINES[m.type];
  const kw = Math.round(m.load * def.outputKW);
  const left = units(m.fuel);
  const mj =
    m.burn + (Object.keys(m.fuel) as ItemId[]).reduce((n, id) => n + (m.fuel[id] ?? 0) * (ITEMS[id].fuelMJ ?? 0), 0);
  const dry = def.tank > 0 && m.water < 0.05;
  const [tone, status]: [Tone, string] = !m.powered
    ? ["off", dry ? t("fieldUi.faceNoWater") : t("fieldUi.faceNoFuel")]
    : m.working
      ? ["ok", t("fieldUi.faceGenerating")]
      : ["warn", t("fieldUi.faceWait")];
  const rest = kw > 0 ? duration((mj * 1000 * def.fuelEfficiency) / kw) : `${Math.round(mj)} MJ`;
  const rows: ScreenFace["rows"] =
    def.tank > 0
      ? [
          [t("fieldUi.faceWater"), `${Math.floor(m.water)}/${def.tank} L`],
          [t("fieldUi.faceFuelAbbr"), `${left} u`],
        ]
      : [];
  const note = t("fieldUi.faceFuelNote", { left, rest });
  const grid = net && m.working && m.powered ? gridLoad(net) : undefined;
  if (grid?.status)
    return {
      tone: grid.tone,
      status: grid.status,
      rows,
      big: powerText(kw, def.outputKW),
      side: grid.short,
      bar: m.load,
      note: `${t("holoMachineMore.rGrid")} · ${grid.value}`,
    };
  return { tone, status, rows, big: powerText(kw, def.outputKW), side: "", bar: m.load, note };
}

/** A solar panel's display (kW it gets now, how much sun, in use) and a battery's (charge, kW in or out, status). */
export function powerFace(m: MachineState): ScreenFace {
  const def = MACHINES[m.type];
  const flow = m.flow ?? 0;
  if (m.type === "hydro" || m.type === "geothermal")
    return {
      tone: m.working ? "ok" : "warn",
      status: t(m.working ? "fieldUi.faceGenerating" : "fieldUi.faceWait"),
      big: powerText(Math.round(m.load * def.outputKW), flow),
      side: pct(flow / def.outputKW),
      bar: flow / def.outputKW,
      note: m.type === "geothermal" ? def.name : t("holoMachineMore.hydroOut"),
      rows: [],
    };
  if (m.type === "solar") {
    const sun = flow / def.outputKW;
    const [tone, status]: [Tone, string] =
      flow > 0 ? ["ok", t("fieldUi.faceSolarOn")] : ["warn", t("fieldUi.faceNight")];
    const used = Math.round(m.load * def.outputKW);
    const note = flow > 0 ? t("fieldUi.faceSunUse", { used, pct: pct(sun) }) : t("fieldUi.faceNoSun");
    return { tone, status, big: `${flow} / ${def.outputKW} kW`, side: `☀ ${pct(sun)}`, bar: sun, note, rows: [] };
  }
  const charge = m.charge ?? 0;
  const share = charge / def.capacity;
  const [tone, status]: [Tone, string] =
    flow > 0
      ? ["ok", t("fieldUi.faceCharging")]
      : flow < 0
        ? ["warn", t("fieldUi.faceDischarging")]
        : share >= 0.999
          ? ["ok", t("fieldUi.faceFullF")]
          : charge <= 0.01
            ? ["off", t("fieldUi.faceEmptyF")]
            : ["warn", t("fieldUi.faceStandby")];
  const note =
    flow > 0
      ? t("fieldUi.faceFullIn", { flow, time: duration(((def.capacity - charge) * 1000) / flow) })
      : flow < 0
        ? t("fieldUi.faceLastsFor", { flow, time: duration((charge * 1000) / -flow) })
        : `${charge.toFixed(1)} / ${def.capacity} MJ`;
  return { tone, status, big: pct(share), side: `${charge.toFixed(1)} MJ`, bar: share, note, rows: [] };
}
