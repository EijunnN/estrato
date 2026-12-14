import { ITEMS } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { FLUIDS } from "../../shared/refining/fluids";
import { WASTE, wasteFull } from "../../shared/refining/machines";
import { cycleOf, extraFull, fluidShort, missing, outputFull } from "../../shared/rules/production";
import type { MachineLook } from "../machines/MachineView";
import { duration, type ScreenFace, type Tone } from "../machines/machineStatus";

export const REFINING_TYPES: ReadonlySet<MachineType> = new Set([
  ...(["fluid_tank", "gas_collector", "refinery", "reactor"] as const),
]);
const units = (inv: MachineState["output"]) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
const pct = (share: number) => `${Math.round(Math.max(0, Math.min(1, share)) * 100)} %`;
/** Signed litres per second, as a tank shows them. */
export const rate = (lps: number) => (lps > 0 ? `+${lps.toFixed(1)} L/s` : `${lps.toFixed(1)} L/s`);

/** How a refining machine shows on its model: what fills its gauge, and the fluid in a tank's sight glass. */
export function refiningLook(m: MachineState): MachineLook {
  const def = MACHINES[m.type];
  if (m.type === "fluid_tank") {
    const flowing = Math.abs(m.flow ?? 0) > 0.01;
    return { working: flowing, powered: m.water > 0.05, fill: m.water / def.tank, load: 0, fluid: m.fluid ?? null };
  }
  const fill = m.type === "refinery" ? units(m.output) / def.capacity : m.water / Math.max(1, def.tank || def.capacity);
  return { working: m.working, powered: m.powered, fill, load: m.load };
}

/** What a refining machine's display says; `power`: its network's coverage 0..1. */
export function refiningFace(m: MachineState, power: number): ScreenFace {
  const def = MACHINES[m.type];
  const low = m.working && power < 0.99;
  const run = (status: string): [Tone, string] => [low ? "warn" : "ok", status];
  const face = ([tone, status]: [Tone, string], f: Omit<ScreenFace, "tone" | "status">) => ({ tone, status, ...f });
  if (m.type === "fluid_tank") {
    const kind = m.fluid ?? null;
    const flow = m.flow ?? 0;
    const note =
      flow > 0.01 ? t("plantUi.faceFilling") : flow < -0.01 ? t("plantUi.faceSharing") : t("plantUi.faceIdle");
    return face(kind && m.water > 0.05 ? ["ok", FLUIDS[kind].upper] : ["warn", t("plantUi.faceEmpty")], {
      big: `${Math.floor(m.water)} / ${def.tank} L`,
      side: rate(flow),
      bar: m.water / def.tank,
      note,
      rows: [],
    });
  }
  if (m.type === "gas_collector") {
    const state: [Tone, string] = !m.powered
      ? ["off", t("plantUi.faceNoGrid")]
      : m.working
        ? run(t("plantUi.faceCapturing"))
        : ["warn", t("plantUi.faceFull")];
    const lpm = m.working ? Math.round(def.rate * 60 * power * speedMult(m)) : 0;
    const note = low
      ? t("plantUi.facePowerAt", { pct: pct(power) })
      : t("plantUi.faceGasNote", { n: Math.floor(m.water), cap: def.capacity });
    return face(state, {
      big: `${lpm} L/min`,
      side: pct(m.water / def.capacity),
      bar: m.water / def.capacity,
      note,
      rows: [],
    });
  }
  if (m.type === "reactor") {
    const kw = Math.round(m.load * def.outputKW);
    const rods = m.fuel.fuel_rod ?? 0;
    const dry = m.water < 0.05;
    const waste = m.output[WASTE.ITEM] ?? 0;
    const state: [Tone, string] =
      wasteFull(m) && !m.working
        ? ["warn", t("plantUi.faceWasteFull")]
        : !m.powered
          ? ["off", t(dry ? "plantUi.faceNoCoolant" : "plantUi.faceNoRods")]
          : m.working
            ? ["ok", t("plantUi.faceFission")]
            : ["warn", t("plantUi.faceStandby")];
    const mj = m.burn + rods * (ITEMS.fuel_rod.fuelMJ ?? 0);
    const note = t("plantUi.faceRodsNote", {
      n: rods,
      left: kw > 0 ? duration((mj * 1000) / kw) : `${Math.round(mj)} MJ`,
    });
    const rows: ScreenFace["rows"] = [
      [t("plantUi.faceWater"), `${Math.floor(m.water)}/${def.tank} L`],
      [t("plantUi.faceRods"), String(rods)],
      [t("plantUi.faceWaste"), `${waste}/${WASTE.CAP}`],
    ];
    return face(state, { big: `${(kw / 1000).toFixed(2)} MW`, side: "", bar: m.load, note, rows });
  }
  const c = cycleOf(m);
  if (!c)
    return face(["warn", t("plantUi.faceNoRecipe")], {
      ...{ big: t("plantUi.facePickRecipe"), side: "", bar: 0, note: t("plantUi.facePageHint"), rows: [] },
    });
  const lack = missing(m, c);
  const dry = fluidShort(m, c) && c.fluid ? FLUIDS[c.fluid[0]].upper : null;
  const state: [Tone, string] = outputFull(m, c)
    ? ["warn", t("plantUi.faceOutFull")]
    : extraFull(m, c)
      ? ["warn", t("plantUi.faceExtraFull")]
      : !m.powered
        ? ["off", t("plantUi.faceNoGrid")]
        : m.working
          ? run(t("plantUi.faceRefining"))
          : ["warn", t("plantUi.faceNeeds", { what: dry ?? ITEMS[lack ?? c.uses[0]![0]].short.toUpperCase() })];
  const lpm = m.working ? Math.round((60 / c.seconds) * c.makes[1] * power * speedMult(m)) : 0;
  const input = c.uses[0]?.[0];
  const rows: ScreenFace["rows"] = [
    [input ? ITEMS[input].short : "—", String(input ? (m.input[input] ?? 0) : 0)],
    [c.fluid ? FLUIDS[c.fluid[0]].name.split(" ")[0]! : t("plantUi.faceFluid"), `${Math.floor(m.water)} L`],
    [t("plantUi.faceOutput"), String(units(m.output))],
  ];
  return face(state, {
    big: ITEMS[c.makes[0]].short,
    side: `${lpm}/min`,
    bar: m.working ? m.progress : 0,
    note: "",
    rows,
  });
}
