import { expect, test } from "bun:test";
import { MIX_REASON } from "../../../src/shared/refining/fluids";
import { buildRig } from "../../support/buildRig";

test("a player lays pipes flange by flange: each outlet of a tower to its own tank, and no two fluids ever meet", () => {
  const { build, p, sent } = buildRig({ pipe: 80 });
  const m = build.machines;
  // On a foundation's height, so the hills of the test world do not get in the way.
  const at = (type: Parameters<typeof m.add>[0], x: number, z: number, rot = 0) =>
    Object.assign(m.add(type, x, z, rot, 0, null), { y: 40 });
  const tower = at("distiller", 0, 0);
  // Each tank turned so that one of its four flanges faces the tower's side.
  const tanks = [-2.2, 0, 2.2].map((z, i) => at("tank2", 16 + i * 0.01, z * 5, 0));
  const pump = at("pump", -18, 0, Math.PI / 2);
  Object.assign(p.state, { x: 6, z: 0 });
  const fails = () => sent.filter((s) => s.t === "piped" && !s.ok).map((s) => (s.t === "piped" ? s.reason : ""));
  // Outlets 1..3 (naphtha, fuel oil, gas), each to the flange of its tank that looks back at the tower (-X: the fourth).
  for (const [i, tank] of tanks.entries())
    build.handle(p, { t: "pipe", a: tower.id, b: tank.id, aSlot: 1 + i, bSlot: 3 });
  expect(fails()).toEqual([]);
  expect(build.pipes.list().map((x) => [x.a, x.b, x.aSlot, x.bSlot])).toEqual(
    tanks.map((tank, i) => [tower.id, tank.id, 1 + i, 3]),
  );
  expect(p.inventory.pipe).toBe(80 - build.pipes.list().reduce((n, x) => n + x.cost, 0));
  // A flange takes one pipe; water may not go into the crude inlet... nor a second line into a tank holding naphtha.
  build.handle(p, { t: "pipe", a: tower.id, b: tanks[0]!.id, aSlot: 1, bSlot: 2 });
  build.handle(p, { t: "pipe", a: pump.id, b: tower.id, bSlot: 0 });
  tanks[0]!.fluid = "naphtha";
  tanks[0]!.water = 50;
  build.handle(p, { t: "pipe", a: tower.id, b: tanks[0]!.id, aSlot: 3, bSlot: 2 });
  expect(build.pipes.list()).toHaveLength(3);
  expect(fails().filter((r) => r === MIX_REASON())).toHaveLength(1);
  expect(fails()).toHaveLength(3);
  // Running, each tank fills with its own fraction.
  tower.fluids = { crude: 240 };
  const gen = m.add("thermal", 60, 60, 0, 0, null);
  Object.assign(gen, { water: 90, fuel: { coal: 50 } });
  m.addCable(gen.id, tower.id, 1);
  for (let i = 0; i < 300; i++) build.tick(0.1);
  expect(tanks.map((x) => x.fluid)).toEqual(["naphtha", "heavy_oil", "gas"]);
  expect(tanks.every((x) => x.water > 0)).toBe(true);
  // Taking a pipe up gives its pieces back.
  const first = build.pipes.list()[0]!;
  const had = p.inventory.pipe ?? 0;
  build.handle(p, { t: "unpipe", pipe: first.id });
  expect(p.inventory.pipe).toBe(had + first.cost);
});
