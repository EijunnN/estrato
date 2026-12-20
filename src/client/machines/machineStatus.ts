import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { SMELTING, smeltRecipe } from "../../shared/data/production/smelting";
import type { TechState } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import { drillsOre, richness } from "../../shared/mills/cycles";
import type { CableState, Inventory, MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { isLab } from "../../shared/physics/catalog";
import {
  coverage,
  isGenerator,
  liveCables,
  type NetworkStats,
  networkStats,
  networks,
} from "../../shared/rules/network";
import { cycleOf, missing, outputFull } from "../../shared/rules/production";
import { isStore } from "../../shared/storage/types";
import { nexusFace, nexusReady } from "../holo/tech/techText";
import { labFace } from "../physics/labFace";
import { generatorFace } from "./faces/powerFaces";
import { specialFace, specialLook } from "./faces/specialFaces";
import type { MachineLook } from "./MachineView";

export type Tone = "ok" | "warn" | "off";

export interface ScreenFace {
  tone: Tone;
  status: string;
  big: string;
  side: string;
  bar: number; // 0..1 bar under the figures
  note: string;
  rows: Array<[string, string]>;
  bars?: Array<[string, number]>; // instead of rows: up to four [label, fill 0..1] mini bars (the manufacturer's)
}

const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
const pct = (share: number) => `${Math.round(share * 100)} %`;
export function duration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** The display's text as one string: the canvas is redrawn only when it changes (the bar in 2 % steps). */
export const faceKey = (f: ScreenFace) =>
  [f.tone, f.status, f.big, f.side, Math.round(f.bar * 50), f.note, ...[...f.rows, ...(f.bars ?? [])].flat()].join("|");

/** How a machine's state shows on its model: lamps, gauges, glow (a nexus works while the room researches). */
export function lookOf(m: MachineState, research?: TechState): MachineLook {
  if (m.type === "nexus") return { working: !!research?.active || nexusReady(), powered: true, fill: 0, load: 0 };
  if (m.type === "lift") return { working: units(m.items) > 0, powered: true, fill: 0, load: 0, reversed: m.reversed };
  const special = specialLook(m);
  if (special) return special;
  const cap = MACHINES[m.type].capacity;
  const held =
    drillsOre(m.type) || m.type.startsWith("pump")
      ? m.type.startsWith("pump")
        ? m.water
        : m.stored
      : units(isStore(m.type) ? m.items : m.fuel);
  return { working: m.working, powered: m.powered, fill: cap <= 0 ? 0 : held / cap, load: m.load };
}

/** One set of live grid stats per network, indexed by machine id. */
export function networkPower(machines: Iterable<MachineState>, cables: Iterable<CableState>) {
  const byId = new Map<number, MachineState>();
  for (const m of machines) byId.set(m.id, m);
  const out = new Map<number, NetworkStats>();
  for (const group of networks(byId.keys(), liveCables(byId, cables))) {
    const members = group.map((id) => byId.get(id)).filter((m): m is MachineState => !!m);
    const stats = networkStats(members);
    for (const id of group) out.set(id, stats);
  }
  return out;
}

/** Use grid totals for overload warnings, or just coverage when only a speed estimate is known. */
export function screenFace(m: MachineState, grid: number | NetworkStats, research?: TechState): ScreenFace | null {
  const power = typeof grid === "number" ? grid : coverage(grid);
  if (m.type === "nexus") return research ? nexusFace(research) : null;
  const special = specialFace(m, power);
  if (special) return special;
  const def = MACHINES[m.type];
  const low = m.working && power < 0.99;
  const running = (status: string): [Tone, string] => [low ? "warn" : "ok", status];
  const face = (
    state: [Tone, string],
    rest: Omit<ScreenFace, "tone" | "status" | "rows">,
    rows: ScreenFace["rows"] = [],
  ) => ({
    tone: state[0],
    status: state[1],
    rows,
    ...rest,
  });
  if (isLab(m.type)) return labFace(m, power);
  if (drillsOre(m.type)) {
    const stored = Math.floor(m.stored); // the hopper fills continuously: show whole units
    const state: [Tone, string] =
      stored >= def.capacity
        ? ["warn", t("fieldUi.faceFull")]
        : !m.powered
          ? ["off", t("fieldUi.faceNoGrid")]
          : m.working
            ? running(t("fieldUi.faceActive"))
            : ["warn", t("fieldUi.faceWait")];
    const rate = m.working ? Math.round(def.rate * richness(m.type, m.node) * 60 * power * speedMult(m)) : 0;
    const note = low
      ? t("fieldUi.facePowerAt", { pct: pct(power) })
      : t("fieldUi.faceInHopper", { ore: ITEMS[m.ore ?? "ferrite_ore"].short });
    return face(state, {
      big: `${stored} / ${def.capacity}`,
      side: `${rate}/min`,
      bar: stored / def.capacity,
      note,
    });
  }
  if (m.type === "smelter") {
    const r = smeltRecipe(m.recipe) ?? SMELTING[0];
    const ore = r ? (m.input[r.input] ?? 0) : units(m.input);
    const made = units(m.output);
    const state: [Tone, string] =
      made >= def.capacity
        ? ["warn", t("fieldUi.faceFullF")]
        : !m.powered
          ? ["off", t("fieldUi.faceNoGrid")]
          : m.working
            ? running(t("fieldUi.faceSmelting"))
            : ["warn", t("fieldUi.faceNoOre")];
    const rate = m.working && r ? Math.round((60 / r.seconds) * r.outCount * power * speedMult(m)) : 0;
    const note = low ? t("fieldUi.faceIngotsLow", { pct: pct(power), rate }) : t("fieldUi.faceIngots", { rate });
    return face(state, { big: `IN ${ore} → OUT ${made}`, side: "", bar: m.working ? m.progress : 0, note });
  }
  if (m.type === "assembler") {
    // Recipe and rate up top; under the bar, ingredient A, ingredient B and what it made.
    const c = cycleOf(m);
    if (!c)
      return face(["warn", t("fieldUi.faceNoRecipe")], {
        big: t("fieldUi.facePickRecipe"),
        side: "",
        bar: 0,
        note: t("fieldUi.faceAsmPage"),
      });
    const lack = missing(m, c);
    const state: [Tone, string] = outputFull(m, c)
      ? ["warn", t("fieldUi.faceFull")]
      : !m.powered
        ? ["off", t("fieldUi.faceNoGrid")]
        : m.working
          ? running(t("fieldUi.faceAssembling"))
          : ["warn", t("fieldUi.faceLacks", { item: ITEMS[lack ?? c.uses[0]![0]].short.toUpperCase() })];
    const rate = m.working ? Math.round((60 / c.seconds) * c.makes[1] * power * speedMult(m)) : 0;
    const rows = c.uses.map(([item]): [string, string] => [ITEMS[item].short, String(m.input[item] ?? 0)]);
    rows.push([t("fieldUi.faceOutput"), String(units(m.output))]);
    return face(
      state,
      { big: ITEMS[c.makes[0]].short, side: `${rate}/min`, bar: m.working ? m.progress : 0, note: "" },
      rows,
    );
  }
  if (m.type.startsWith("pump")) {
    const state: [Tone, string] = !m.powered
      ? ["off", t("fieldUi.faceNoGrid")]
      : m.working
        ? running(t("fieldUi.facePumping"))
        : ["warn", t("fieldUi.faceFull")];
    const rate = m.working ? Math.round(def.rate * richness(m.type, m.node) * 60 * power * speedMult(m)) : 0;
    const note = low
      ? t("fieldUi.facePowerAt", { pct: pct(power) })
      : t("fieldUi.faceTank", { n: Math.floor(m.water), cap: def.capacity });
    return face(state, { big: `${rate} L/min`, side: pct(m.water / def.capacity), bar: m.water / def.capacity, note });
  }
  if (isGenerator(m)) return generatorFace(m, typeof grid === "number" ? undefined : grid);
  if (isStore(m.type)) {
    const n = units(m.items);
    const top = (Object.keys(m.items) as ItemId[])
      .filter((id) => (m.items[id] ?? 0) > 0)
      .sort((a, b) => (m.items[b] ?? 0) - (m.items[a] ?? 0))
      .slice(0, 3)
      .map((id): [string, string] => [ITEMS[id].short, String(m.items[id] ?? 0)]);
    const state: [Tone, string] =
      n >= def.capacity
        ? ["warn", t("fieldUi.faceFull")]
        : ["ok", n > 0 ? t("fieldUi.faceStorage") : t("fieldUi.faceEmpty")];
    return face(
      state,
      { big: `${n} / ${def.capacity}`, side: pct(n / def.capacity), bar: n / def.capacity, note: "" },
      top,
    );
  }
  return null;
}
