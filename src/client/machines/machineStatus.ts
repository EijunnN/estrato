import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { SMELTING, smeltRecipe } from "../../shared/data/production/smelting";
import type { TechState } from "../../shared/data/tech";
import type { CableState, Inventory, MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { coverage, isGenerator, liveCables, networkStats, networks } from "../../shared/rules/network";
import { cycleOf, missing, outputFull } from "../../shared/rules/production";
import { nexusFace, nexusReady } from "../holo/tech/techText";
import { specialFace, specialLook } from "./faces/specialFaces";
import type { MachineLook } from "./MachineView";

/** Status color of a display's top band: green working, amber waiting / low power / full, red without power or fuel. */
export type Tone = "ok" | "warn" | "off";

/** What a machine's built-in display shows (see MachineScreen). */
export interface ScreenFace {
  tone: Tone;
  status: string;
  /** The big figure, and a smaller one at its right. */
  big: string;
  side: string;
  bar: number; // 0..1 bar under the figures
  /** Bottom line, unless there are rows: up to three [short name, count] pairs. */
  note: string;
  rows: Array<[string, string]>;
  bars?: Array<[string, number]>; // instead of rows: up to four [label, fill 0..1] mini bars (the manufacturer's)
}

const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
const pct = (share: number) => `${Math.round(share * 100)} %`;
/** A duration for a display: "40 s", "12 min", "2 h 5 min". */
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
    m.type === "extractor" || m.type === "pump"
      ? m.type === "pump"
        ? m.water
        : m.stored
      : units(m.type === "storage" ? m.items : m.fuel);
  return { working: m.working, powered: m.powered, fill: cap <= 0 ? 0 : held / cap, load: m.load };
}

/** Share of each machine's network demand its generators cover (0..1), by machine id. */
export function networkPower(machines: Iterable<MachineState>, cables: Iterable<CableState>) {
  const byId = new Map<number, MachineState>();
  for (const m of machines) byId.set(m.id, m);
  const out = new Map<number, number>();
  for (const group of networks(byId.keys(), liveCables(byId, cables))) {
    const members = group.map((id) => byId.get(id)).filter((m): m is MachineState => !!m);
    const share = coverage(networkStats(members));
    for (const id of group) out.set(id, share);
  }
  return out;
}

/** What a machine's display says, read from its state; `power` is its network's coverage 0..1. Poles have none. */
export function screenFace(m: MachineState, power: number, research?: TechState): ScreenFace | null {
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
  if (m.type === "extractor") {
    const stored = Math.floor(m.stored); // the hopper fills continuously: show whole units
    const state: [Tone, string] =
      stored >= def.capacity
        ? ["warn", "LLENO"]
        : !m.powered
          ? ["off", "SIN RED"]
          : m.working
            ? running("ACTIVO")
            : ["warn", "ESPERA"];
    const rate = m.working ? Math.round(def.rate * 60 * power * speedMult(m)) : 0;
    const note = low ? `Energía al ${pct(power)}` : `${ITEMS[m.ore ?? "ferrite_ore"].short} en la tolva`;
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
        ? ["warn", "LLENA"]
        : !m.powered
          ? ["off", "SIN RED"]
          : m.working
            ? running("FUNDIENDO")
            : ["warn", "SIN MENA"];
    const rate = m.working && r ? Math.round((60 / r.seconds) * r.outCount * power * speedMult(m)) : 0;
    const note = low ? `Energía al ${pct(power)} · ${rate} lingotes/min` : `${rate} lingotes/min`;
    return face(state, { big: `IN ${ore} → OUT ${made}`, side: "", bar: m.working ? m.progress : 0, note });
  }
  if (m.type === "assembler") {
    // Recipe and rate up top; under the bar, ingredient A, ingredient B and what it made.
    const c = cycleOf(m);
    if (!c)
      return face(["warn", "SIN RECETA"], {
        big: "Elige receta",
        side: "",
        bar: 0,
        note: "E · página del ensamblador",
      });
    const lack = missing(m, c);
    const state: [Tone, string] = outputFull(m, c)
      ? ["warn", "LLENO"]
      : !m.powered
        ? ["off", "SIN RED"]
        : m.working
          ? running("ENSAMBLANDO")
          : ["warn", `FALTA ${ITEMS[lack ?? c.uses[0]![0]].short.toUpperCase()}`];
    const rate = m.working ? Math.round((60 / c.seconds) * c.makes[1] * power * speedMult(m)) : 0;
    const rows = c.uses.map(([item]): [string, string] => [ITEMS[item].short, String(m.input[item] ?? 0)]);
    rows.push(["Salida", String(units(m.output))]);
    return face(
      state,
      { big: ITEMS[c.makes[0]].short, side: `${rate}/min`, bar: m.working ? m.progress : 0, note: "" },
      rows,
    );
  }
  if (m.type === "pump") {
    const state: [Tone, string] = !m.powered
      ? ["off", "SIN RED"]
      : m.working
        ? running("BOMBEANDO")
        : ["warn", "LLENO"];
    const rate = m.working ? Math.round(def.rate * 60 * power * speedMult(m)) : 0;
    const note = low ? `Energía al ${pct(power)}` : `Depósito ${Math.floor(m.water)} / ${def.capacity} L`;
    return face(state, { big: `${rate} L/min`, side: pct(m.water / def.capacity), bar: m.water / def.capacity, note });
  }
  if (isGenerator(m)) {
    const kw = Math.round(m.load * def.outputKW);
    const left = units(m.fuel);
    const mj =
      m.burn + (Object.keys(m.fuel) as ItemId[]).reduce((n, id) => n + (m.fuel[id] ?? 0) * (ITEMS[id].fuelMJ ?? 0), 0);
    const dry = def.tank > 0 && m.water < 0.05;
    const state: [Tone, string] = !m.powered
      ? ["off", dry ? "SIN AGUA" : "SIN COMB."]
      : m.working
        ? ["ok", "GENERANDO"]
        : ["warn", "ESPERA"];
    const note = `Comb. ${left} u · ${kw > 0 ? duration((mj * 1000 * def.fuelEfficiency) / kw) : `${Math.round(mj)} MJ`}`;
    const rows: ScreenFace["rows"] =
      def.tank > 0
        ? [
            ["Agua", `${Math.floor(m.water)}/${def.tank} L`],
            ["Comb.", `${left} u`],
          ]
        : [];
    return face(state, { big: `${kw} / ${def.outputKW} kW`, side: "", bar: m.load, note }, rows);
  }
  if (m.type === "storage") {
    const n = units(m.items);
    const top = (Object.keys(m.items) as ItemId[])
      .filter((id) => (m.items[id] ?? 0) > 0)
      .sort((a, b) => (m.items[b] ?? 0) - (m.items[a] ?? 0))
      .slice(0, 3)
      .map((id): [string, string] => [ITEMS[id].short, String(m.items[id] ?? 0)]);
    const state: [Tone, string] = n >= def.capacity ? ["warn", "LLENO"] : ["ok", n > 0 ? "ALMACÉN" : "VACÍO"];
    return face(
      state,
      { big: `${n} / ${def.capacity}`, side: pct(n / def.capacity), bar: n / def.capacity, note: "" },
      top,
    );
  }
  return null;
}
