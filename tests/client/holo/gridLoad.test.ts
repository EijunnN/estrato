import { expect, test } from "bun:test";
import { C } from "../../../src/client/holo/HoloUI";
import { gridColor, gridRow, outputRow } from "../../../src/client/holo/pages/tools/gridRows";
import { networkPower, screenFace } from "../../../src/client/machines/machineStatus";
import { networkStats } from "../../../src/shared/rules/network";
import { buildRig } from "../../support/buildRig";

test("the generator and terminal separate capped output from active grid demand", () => {
  const {
    build: { machines: m },
  } = buildRig();
  const gen = m.add("generator", 0, 0, 0, 0, null);
  Object.assign(gen, { working: true, powered: true, load: 1 });
  for (const type of ["extractor", "smelter", "assembler"] as const) {
    const consumer = m.add(type, 10, 10, 0, 0, null);
    consumer.working = true;
    m.addCable(gen.id, consumer.id, 1);
  }
  const grid = networkPower(m.all.values(), m.cables.values()).get(gen.id)!;
  expect(screenFace(gen, grid)).toMatchObject({
    tone: "off",
    status: "SOBRECARGA",
    big: "240 / 240 kW",
    side: "Faltan 30 kW",
    note: "Red · 270 / 240 kW",
  });
  expect(gridRow(grid)).toEqual(["Demanda / capacidad", "270 / 240 kW · Faltan 30 kW", C.bad]);
  expect(outputRow(grid, 1, 240)[2]).toBe(C.bad);
  const backup = m.add("generator", 1, 1, 0, 0, null);
  backup.powered = true;
  m.addCable(gen.id, backup.id, 1);
  const restored = networkPower(m.all.values(), m.cables.values()).get(gen.id)!;
  expect(gridColor(restored)).toBe(C.ok);
  expect(screenFace(gen, restored)?.status).toBe("GENERANDO");
});
test("full load is amber until actual demand exceeds capacity, fuel faults still take priority", () => {
  const {
    build: { machines: m },
  } = buildRig();
  const gen = m.add("generator", 0, 0, 0, 0, null);
  const grid = { ...networkStats([]), capacityKW: 240, demandKW: 240, usedKW: 240 };
  expect(gridColor({ ...grid, demandKW: 204 })).toBe(C.ok);
  expect(gridColor({ ...grid, demandKW: 205 })).toBe(C.amber);
  expect(gridColor(grid)).toBe(C.amber);
  expect(screenFace({ ...gen, working: true, powered: true, load: 1 }, grid)?.status).toBe("RED AL LÍMITE");
  expect(screenFace(gen, { ...grid, demandKW: 270 })?.status).toBe("SIN COMB.");
});
