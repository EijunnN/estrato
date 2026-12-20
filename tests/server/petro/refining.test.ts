import { expect, test } from "bun:test";
import { runProcess } from "../../../src/server/petro/process";
import { diagnosis } from "../../../src/shared/control/status";
import { PROCESSES } from "../../../src/shared/petro/recipes";
import { petroRig, run } from "../../support/petro/rig";

test("a distillation tower turns 120 L/min of crude into naphtha, fuel oil and gas at once, each on its own flange", () => {
  const { build, put, pipe, power } = petroRig();
  const well = put("oil_pump");
  const tower = put("distiller");
  const tanks = [put("tank2"), put("tank2"), put("tank2")];
  pipe(well, tower, undefined, 0);
  for (const [i, tank] of tanks.entries()) pipe(tower, tank, 1 + i);
  power(well, tower);
  run(build, 60);
  expect(tanks.map((x) => x.fluid)).toEqual(["naphtha", "heavy_oil", "gas"]);
  const [naphtha, heavy, gas] = tanks.map(
    (x, i) => x.water + (tower.fluids?.[(["naphtha", "heavy_oil", "gas"] as const)[i]!] ?? 0),
  );
  // One minute, less the first cycle's wait for crude: 6 : 4 : 2 of every 12 L.
  expect(naphtha! / heavy!).toBeCloseTo(1.5, 5);
  expect(naphtha! / gas!).toBeCloseTo(3, 5);
  expect(naphtha!).toBeGreaterThan(50);
  expect(naphtha!).toBeLessThanOrEqual(60);
  expect(build.pipes.list().map((p) => p.fluid)).toEqual(["crude", "naphtha", "heavy_oil", "gas"]);
});

test("ignoring the fuel oil fills its outlet and stops the tower safely, with the reason on its panel", () => {
  const { build, put, pipe, power } = petroRig();
  const tower = put("distiller");
  const naphtha = put("tank3");
  const gas = put("tank3");
  pipe(tower, naphtha, 1);
  pipe(tower, gas, 3);
  power(tower);
  tower.fluids = { crude: 240 };
  const feed = () => {
    tower.fluids!.crude = 240; // an endless supply of crude
  };
  run(build, 600, feed);
  const stuck = tower.fluids?.heavy_oil ?? 0;
  expect(stuck).toBe(240); // its fuel oil tank, full
  expect(tower.working).toBe(false);
  expect(diagnosis(tower)).toBe("Producción detenida · Salida de fuelóleo pesado llena");
  // Nothing was lost or invented while it stood: the other outlets got exactly their share of what was distilled.
  const cycles = stuck / 4;
  expect(naphtha.water + (tower.fluids?.naphtha ?? 0)).toBeCloseTo(cycles * 6, 6);
  expect(gas.water + (tower.fluids?.gas ?? 0)).toBeCloseTo(cycles * 2, 6);
  // Take the fuel oil away and it goes on.
  const drain = put("tank2");
  pipe(tower, drain, 2);
  run(build, 10, feed);
  expect(tower.working).toBe(true);
  expect(drain.fluid).toBe("heavy_oil");
});

test("every recipe conserves what it is given: a cycle uses and makes exactly its figures, or nothing at all", () => {
  for (const r of PROCESSES) {
    const { build, put } = petroRig();
    const m = put(r.machine);
    m.recipe = r.id;
    m.input = Object.fromEntries(r.uses);
    m.fluids = Object.fromEntries(r.fluids);
    expect([r.id, runProcess(m, 1, r.seconds / 2)]).toEqual([r.id, true]);
    expect([r.id, m.output, m.input]).toEqual([r.id, {}, Object.fromEntries(r.uses)]);
    runProcess(m, 1, r.seconds / 2 + 1e-6);
    expect([r.id, m.output]).toEqual([r.id, Object.fromEntries(r.makes)]);
    for (const [item] of r.uses) expect(m.input[item]).toBe(0);
    for (const [fluid] of r.fluids) expect(m.fluids[fluid]).toBe(0);
    for (const [fluid, n] of r.gives) expect([r.id, fluid, m.fluids[fluid]]).toEqual([r.id, fluid, n]);
    // No fluid goes in and out of the same plant: a flange is an inlet or an outlet, never both.
    expect(r.fluids.filter(([f]) => r.gives.some(([g]) => g === f))).toEqual([]);
    expect(build.machines.all.size).toBe(1);
  }
});
