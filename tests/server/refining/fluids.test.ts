import { expect, test } from "bun:test";
import { fluidLookup } from "../../../src/shared/refining/fluidNet";
import { MIX_REASON } from "../../../src/shared/refining/fluids";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { TOXIC, WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { drills, empty, powered, run } from "../../support/refineRig";

const world = new WorldGen(5); // the world buildRig plays in

test("water and gas never share a pipe network: checkPipe refuses the pipe that would join them", () => {
  const { build } = buildRig();
  const m = build.machines;
  const pump = m.add("pump", 0, 0, 0, 0, null);
  const fork = m.add("pipe_support", 0, 12, 0, 0, null);
  const gas = m.add("gas_collector", 0, 24, Math.PI, 0, null);
  const tank = m.add("fluid_tank", 12, 12, 0, 0, null);
  build.pipes.add(pump.id, fork.id, 10, 5);
  const fluid = fluidLookup(m.all.values(), build.pipes.all.values());
  expect([fluid(pump.id), fluid(fork.id), fluid(gas.id), fluid(tank.id)]).toEqual(["water", "water", "gas", null]);
  const check = (a: typeof pump, b: typeof pump) =>
    checkPipe(world, a, b, build.pipes.all.values(), { pipe: 99 }, 0, fluid);
  // Straight from the pump, or through the support it feeds: refused either way.
  expect(check(pump, gas)).toMatchObject({ ok: false, reason: MIX_REASON() });
  expect(check(fork, gas)).toMatchObject({ ok: false, reason: MIX_REASON() });
  // An empty tank takes either fluid; once it holds gas, water may not reach it.
  expect(check(fork, tank)).not.toMatchObject({ reason: MIX_REASON() });
  tank.fluid = "gas";
  expect(check(fork, tank)).toMatchObject({ ok: false, reason: MIX_REASON() });
});

test("a tank fills with what the pump has to spare, then keeps a turbine running once the pump is cut off", () => {
  const { build, p } = buildRig();
  const m = build.machines;
  const pump = m.add("pump", -20, 0, 0, 0, null);
  const tank = m.add("fluid_tank", 3, 0, 0, 0, null);
  const tur = m.add("turbine", 20, 0, 0, 0, null);
  powered(build, pump);
  const toTank = build.pipes.add(pump.id, tank.id, 20, 10);
  build.pipes.add(tank.id, tur.id, 15, 8);
  run(build, 60); // the turbine has no fuel: everything the pump sends after its boiler is full goes to the tank
  expect([Math.round(tur.water), tank.fluid]).toEqual([30, "water"]);
  expect(tank.water).toBeGreaterThan(70);
  expect(build.pipes.list().every((x) => x.fluid === "water")).toBe(true);
  // Cut the pump off: the tank alone now feeds a turbine at full load (1 L/s).
  build.pipes.remove(toTank.id);
  tur.fuel.coal = 20;
  const ex = drills(build, 8, tur);
  const stocked = tank.water;
  run(build, 30, empty(ex));
  expect([tur.working, tur.water > 25]).toEqual([true, true]);
  expect(tank.water).toBeLessThan(stocked - 15);
  expect(tank.flow ?? 0).toBeLessThan(0); // giving out
  // VACIAR TANQUE: emptied, it takes whichever fluid comes next.
  build.handle(p, { t: "machine", id: tank.id, op: "drain" });
  expect([tank.water, tank.fluid]).toEqual([0, null]);
});

/** A spot in the guaranteed toxic pocket where a gas collector may stand. */
function toxicSpot() {
  const { x: ax, z: az } = world.toxic.anchor;
  for (let r = 12; r < 50; r += 3)
    for (let a = 0; a < 6.28; a += 0.2) {
      const x = ax + Math.cos(a) * r;
      const z = az + Math.sin(a) * r;
      if (world.toxicity(x, z) < TOXIC.THRESHOLD) continue;
      if (checkPlacement(world, { type: "gas_collector", x, z, from: { x, z }, machines: [] }).ok) return { x, z };
    }
  throw new Error("no spot for a gas collector in the toxic pocket");
}

test("a gas collector stands only in toxic air, and compresses gas into its pipe once powered", () => {
  const { build, p, sent } = buildRig({ gas_collector: 2 });
  build.handle(p, { t: "build", item: "gas_collector", x: 6, z: 6, rot: 0 });
  expect(sent.at(-1)).toEqual({ t: "built", ok: false, reason: "Debe ir dentro de una zona tóxica" });
  const s = toxicSpot();
  Object.assign(p.state, { x: s.x, z: s.z });
  build.handle(p, { t: "build", item: "gas_collector", x: s.x, z: s.z, rot: 0 });
  expect(sent.at(-1)).toEqual({ t: "built", ok: true });
  const col = [...build.machines.all.values()].find((x) => x.type === "gas_collector")!;
  const tank = build.machines.add("fluid_tank", s.x + 12, s.z, 0, 0, null);
  powered(build, col);
  build.pipes.add(col.id, tank.id, 10, 5);
  run(build, 20);
  expect([col.fluid, col.working, tank.fluid]).toEqual(["gas", true, "gas"]);
  expect(tank.water).toBeGreaterThan(30); // ~2 L/s
  expect(build.pipes.list()[0]).toMatchObject({ fluid: "gas" });
});
