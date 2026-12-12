import { expect, test } from "bun:test";
import { alertText, Monitor } from "../../src/client/control/Monitor";
import { diagnosis, shortage } from "../../src/shared/control/status";
import { buildRig } from "../support/buildRig";

test("stopped machine diagnostics follow the actual recipe and buffers", () => {
  const m = buildRig().build.machines.add("assembler", 0, 0, 0, 0, null);
  expect(diagnosis(m)).toBe("Sin receta");
  m.type = "smelter";
  m.recipe = "copper_ingot";
  expect(diagnosis(m)).toContain("Falta");
  m.input.copper_ore = 1;
  expect(diagnosis(m)).toBe("Sin energía");
  m.output.copper_ingot = 60;
  expect(diagnosis(m)).toBe("Salida llena");
  m.standby = true;
  expect(diagnosis(m)).toBe("En pausa");
  m.standby = false;
  m.working = true;
  expect(diagnosis(m)).toBeUndefined();
});
test("fuel and cooling alerts clear once supplied", () => {
  const b = buildRig().build;
  for (const type of ["generator", "turbine", "reactor"] as const) {
    const m = b.machines.add(type, 0, 0, 0, 0, null);
    m.water = 2;
    expect(shortage(m)).toBe("Sin combustible");
    m.burn = 10;
    expect(shortage(m)).toBeUndefined();
    if (type !== "generator") {
      m.water = 0;
      expect(shortage(m)).toBe("Sin agua");
      m.standby = true;
      expect(shortage(m)).toBeUndefined();
    }
  }
});
test("network overload, direction and five-minute rolling history", () => {
  const { machines: b } = buildRig().build;
  const g = b.add("generator", 0, -10, 0, 0, null);
  g.powered = true;
  g.burn = 100;
  for (let i = 0; i < 5; i++) {
    const a = b.add("smelter", i, -15, 0, 0, null);
    a.working = true;
    b.addCable(g.id, a.id, 1);
  }
  const f = { machines: () => b.all.values(), cables: () => b.cables.values() };
  const m = new Monitor();
  m.update(2, f, 0, 0);
  expect(alertText(m.alerts[0], 0, 0)).toContain("10 m N");
  expect(m.history[0]).toEqual({ capacityKW: 240, demandKW: 300 });
  for (const a of b.all.values()) a.working = false;
  for (let i = 0; i < 160; i++) m.update(2, f, 0, 0);
  expect(m.alerts).toHaveLength(0);
  expect(m.history).toHaveLength(151);
  expect(m.history[0].demandKW).toBe(0);
});

test("route and drone problems are not reported as ordinary idle time", () => {
  const { machines } = buildRig().build;
  const train = machines.add("train_station", 0, 0, 0, 0, null);
  train.trainStatus = "no_route";
  expect(diagnosis(train)).toBe("Sin ruta");
  const port = machines.add("drone_port", 12, 0, 0, 0, null);
  port.droneStatus = "full";
  expect(diagnosis(port)).toBe("Destino lleno");
});
