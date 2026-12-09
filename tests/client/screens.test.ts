import { expect, test } from "bun:test";
import { objectiveLine } from "../../src/client/holo/tech/techText";
import { duration, faceKey, lookOf, screenFace } from "../../src/client/machines/machineStatus";
import { blankMachine } from "../../src/server/machines/consumers";
import type { MachineType } from "../../src/shared/data/machines";
import { freshTech, TECHS, type TechState } from "../../src/shared/data/tech";
import type { MachineState } from "../../src/shared/net/protocol";

const machine = (type: MachineType, fields: Partial<MachineState> = {}) =>
  blankMachine({ id: 1, type, x: 0, z: 0, rot: 0, hue: 0, node: null, ...fields });
const look = (type: MachineType, fields: Partial<MachineState>, power = 1) => {
  const f = screenFace(machine(type, fields), power);
  return f && [f.tone, f.status, f.big, f.side, f.note];
};

test("the extractor's display: working (and what it drills), low power, full, without power", () => {
  expect(look("extractor", { stored: 12.7, working: true, powered: true })).toEqual([
    "ok",
    "ACTIVO",
    "12 / 60",
    "30/min",
    "Ferrita en la tolva",
  ]);
  expect(look("extractor", { stored: 3, working: true, powered: true, ore: "coal" })?.[4]).toBe("Carbón en la tolva");
  expect(look("extractor", { stored: 12, working: true, powered: true }, 0.5)?.slice(0, 4)).toEqual([
    "warn",
    "ACTIVO",
    "12 / 60",
    "15/min",
  ]);
  expect(look("extractor", { stored: 60, powered: true })?.slice(0, 2)).toEqual(["warn", "LLENO"]);
  expect(look("extractor", {})?.slice(0, 2)).toEqual(["off", "SIN RED"]);
});

test("the smelter's display shows ore in and ingots out, and why it stops", () => {
  const smelting = {
    recipe: "ferrite_ingot",
    input: { ferrite_ore: 20 },
    output: { ferrite_ingot: 5 },
    working: true,
    powered: true,
  };
  expect(look("smelter", smelting)).toEqual(["ok", "FUNDIENDO", "IN 20 → OUT 5", "", "30 lingotes/min"]);
  expect(look("smelter", { powered: true })?.slice(0, 2)).toEqual(["warn", "SIN MENA"]);
  expect(look("smelter", { ...smelting, output: { ferrite_ingot: 60 } })?.slice(0, 2)).toEqual(["warn", "LLENA"]);
  expect(look("smelter", { input: { ferrite_ore: 3 } })?.slice(0, 2)).toEqual(["off", "SIN RED"]);
});

test("the assembler's display: the part it makes, ingredient A, B and output, and what it lacks", () => {
  const working = {
    recipe: "circuit",
    input: { ferrite_ingot: 12, copper_ingot: 30 },
    output: { circuit: 4 },
    working: true,
    powered: true,
  };
  const f = screenFace(machine("assembler", working), 1);
  expect([f?.tone, f?.status, f?.big, f?.side]).toEqual(["ok", "ENSAMBLANDO", "Circuito", "15/min"]);
  expect(f?.rows).toEqual([
    ["Ling. Ferrita", "12"],
    ["Ling. Cobre", "30"],
    ["Salida", "4"],
  ]);
  expect(look("assembler", { ...working, input: { ferrite_ingot: 5 }, working: false })?.slice(0, 2)).toEqual([
    "warn",
    "FALTA LING. COBRE",
  ]);
  expect(look("assembler", { ...working, output: { circuit: 60 } })?.slice(0, 2)).toEqual(["warn", "LLENO"]);
  expect(look("assembler", { ...working, powered: false, working: false })?.slice(0, 2)).toEqual(["off", "SIN RED"]);
  expect(look("assembler", { powered: true })?.slice(0, 3)).toEqual(["warn", "SIN RECETA", "Elige receta"]);
});

test("the generator's display: output, fuel left and how long it lasts", () => {
  // 90 kW drawn, 2 branches (fuelMJ from items.ts) plus what is burning: the note says how long that lasts.
  const f = screenFace(
    machine("generator", { fuel: { branches: 2 }, burn: 0, load: 90 / 240, working: true, powered: true }),
    1,
  );
  expect([f?.tone, f?.status, f?.big]).toEqual(["ok", "GENERANDO", "90 / 240 kW"]);
  expect(f?.note).toMatch(/^Comb\. 2 u · \d+ (s|min)$/);
  expect(look("generator", { fuel: { logs: 1 }, powered: true })?.slice(0, 2)).toEqual(["warn", "ESPERA"]);
  expect(look("generator", {})?.slice(0, 2)).toEqual(["off", "SIN COMB."]);
});

test("the storage's display lists its three biggest stacks; poles have no display", () => {
  const f = screenFace(
    machine("storage", { items: { logs: 4, ferrite_ore: 90, cable: 0, ferrite_ingot: 30, branches: 12 } }),
    1,
  );
  expect([f?.status, f?.big, f?.side]).toEqual(["ALMACÉN", "136 / 600", "23 %"]);
  expect(f?.rows).toEqual([
    ["Ferrita", "90"],
    ["Ling. Ferrita", "30"],
    ["Ramas", "12"],
  ]);
  expect(screenFace(machine("pole"), 1)).toBeNull();
});

test("the display key ignores bar changes under 2 % (no redraw), and durations read well", () => {
  const a = screenFace(machine("smelter", { working: true, powered: true, progress: 0.5 }), 1);
  const b = screenFace(machine("smelter", { working: true, powered: true, progress: 0.505 }), 1);
  const c = screenFace(machine("smelter", { working: true, powered: true, progress: 0.6 }), 1);
  expect(a && b && faceKey(a) === faceKey(b)).toBe(true);
  expect(a && c && faceKey(a) === faceKey(c)).toBe(false);
  expect([duration(42), duration(720), duration(7500)]).toEqual(["42 s", "12 min", "2 h 5 min"]);
});

test("the pump's display: litres a minute, its buffer, full with nowhere to send, without power", () => {
  expect(look("pump", { water: 12.4, working: true, powered: true })).toEqual([
    "ok",
    "BOMBEANDO",
    "120 L/min",
    "41 %",
    "Depósito 12 / 30 L",
  ]);
  expect(look("pump", { water: 30, powered: true })?.slice(0, 3)).toEqual(["warn", "LLENO", "0 L/min"]);
  expect(look("pump", {})?.slice(0, 2)).toEqual(["off", "SIN RED"]);
});

test("the turbine's display: output of 720 kW, its water and fuel, and whether water or fuel is missing", () => {
  const f = screenFace(
    machine("turbine", { load: 0.5, working: true, powered: true, water: 22.6, fuel: { coal: 8 } }),
    1,
  );
  expect(f && [f.tone, f.status, f.big, f.rows]).toEqual([
    "ok",
    "GENERANDO",
    "360 / 720 kW",
    [
      ["Agua", "22/30 L"],
      ["Comb.", "8 u"],
    ],
  ]);
  expect(look("turbine", { fuel: { coal: 8 } })?.slice(0, 2)).toEqual(["off", "SIN AGUA"]);
  expect(look("turbine", { water: 30 })?.slice(0, 2)).toEqual(["off", "SIN COMB."]);
});

test("the nexus's display: the active research with its share and what it lacks; idle, done, sandbox", () => {
  const research = (fields: Partial<TechState>) => ({ ...freshTech(), ...fields });
  const nexus = (tech: TechState) => screenFace(machine("nexus"), 0, tech);
  const s = research({
    active: "assembly",
    unlocked: ["logistics"],
    progress: { assembly: { ferrite_ingot: 50, copper_ingot: 4 } },
  });
  expect(nexus(s)).toEqual({
    ...{ tone: "ok", status: "INVESTIGANDO", big: "Ensamblaje y Electrónica", side: "60 %", note: "" },
    ...{ bar: 54 / 90, rows: [["Ling. Cobre", "4/40"]] },
  });
  expect(objectiveLine(s)).toBe("Ensamblaje y Electrónica · Ling. Cobre 4/40");
  expect(lookOf(machine("nexus"), s).working).toBe(true);
  expect(lookOf(machine("nexus"), research({})).working).toBe(false);
  expect(nexus(research({ unlocked: ["logistics"] }))).toMatchObject({ tone: "warn", status: "SIN INVESTIGACIÓN" });
  const all = TECHS.map((t) => t.id);
  expect(nexus(research({ unlocked: all }))).toMatchObject({ tone: "ok", status: "ÁRBOL COMPLETO" });
  expect(nexus(research({ sandbox: true }))).toMatchObject({ status: "MODO LIBRE", big: "Todo desbloqueado" });
  expect(objectiveLine(research({ sandbox: true, active: "logistics" }))).toBeNull();
  expect(screenFace(machine("nexus"), 0)).toBeNull(); // no research known yet: blank glass
});
