import { ITEMS } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { speedMult } from "../../../shared/overclock/overclock";
import { cycleOf, missing, outputFull } from "../../../shared/rules/production";
import type { MachineLook } from "../MachineView";
import type { ScreenFace, Tone } from "../machineStatus";

const units = (inv: MachineState["output"]) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
/** A share in 2 % steps, so the display redraws only when a bar visibly moves. */
const step = (share: number) => Math.round(Math.max(0, Math.min(1, share)) * 50) / 50;

/** How a manufacturer shows on its model: its gauge follows what it made. */
export function manufacturerLook(m: MachineState): MachineLook {
  return {
    working: m.working,
    powered: m.powered,
    fill: units(m.output) / MACHINES.manufacturer.capacity,
    load: m.load,
  };
}

/**
 * The manufacturer's display: its state (or what stops it) and power, the part it makes with its rate, the cycle,
 * and a bar for each of its three ingredients (stock against its capacity) and for what it made.
 */
export function manufacturerFace(m: MachineState, power: number): ScreenFace {
  const cap = MACHINES.manufacturer.capacity;
  const c = cycleOf(m);
  if (!c)
    return {
      tone: "warn",
      status: t("fieldUi.faceNoRecipe"),
      big: t("fieldUi.facePickRecipe"),
      side: "",
      bar: 0,
      note: t("fieldUi.faceMfrPage"),
      rows: [],
    };
  const lack = missing(m, c);
  const low = m.working && power < 0.99;
  const [tone, status]: [Tone, string] = outputFull(m, c)
    ? ["warn", t("fieldUi.faceFull")]
    : !m.powered
      ? ["off", t("fieldUi.faceNoGrid")]
      : m.working
        ? [
            low ? "warn" : "ok",
            low ? t("fieldUi.facePowerPct", { n: Math.round(power * 100) }) : t("fieldUi.faceCrafting"),
          ]
        : ["warn", t("fieldUi.faceLacks", { item: ITEMS[lack ?? c.uses[0]![0]].short.toUpperCase() })];
  const rate = m.working ? ((60 / c.seconds) * c.makes[1] * power * speedMult(m)).toFixed(1) : "0";
  const bars: Array<[string, number]> = c.uses.map(([item]) => [ITEMS[item].short, step((m.input[item] ?? 0) / cap)]);
  bars.push([`→ ${units(m.output)}`, step(units(m.output) / cap)]);
  return {
    tone,
    status,
    big: ITEMS[c.makes[0]].short,
    side: `${rate}/min`,
    bar: m.working ? m.progress : 0,
    note: "",
    rows: [],
    bars,
  };
}
