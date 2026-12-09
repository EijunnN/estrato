import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import type { MachineState } from "../../../src/shared/net/protocol";
import { networkStats } from "../../../src/shared/rules/network";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const world = new WorldGen(5); // the world buildRig plays in
const run = (build: BuildSystem, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 0.1) {
    each?.();
    build.tick(0.1);
  }
};
/** Consumers that always want power (extractors kept empty), `n` × 90 kW. */
const drills = (build: BuildSystem, n: number, from: MachineState) =>
  Array.from({ length: n }, (_, i) => {
    const ex = build.machines.add("extractor", 100 + i * 7, 100, 0, 0, null);
    build.machines.addCable(from.id, ex.id, 1);
    return ex;
  });
const empty = (list: MachineState[]) => () => {
  for (const ex of list) ex.stored = 0;
};

/** A spot for a pump near the origin, and one on the shore for a pipe support the pump can face. */
function shore() {
  for (let r = 20; r < 400; r += 6)
    for (let a = 0; a < 6.28; a += 0.1) {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!checkPlacement(world, { type: "pump", x, z, from: { x, z }, machines: [] }).ok) continue;
      for (let b = 0; b < 6.28; b += 0.3) {
        const sx = x + Math.cos(b) * 16;
        const sz = z + Math.sin(b) * 16;
        const rot = Math.atan2(sx - x, sz - z); // its flange (+Z) toward the support
        if (!checkPlacement(world, { type: "pipe_support", x: sx, z: sz, from: { x, z }, machines: [] }).ok) continue;
        const pump = { id: 1, type: "pump" as const, x, z, rot };
        if (checkPipe(world, pump, { id: 2, type: "pipe_support", x: sx, z: sz, rot: 0 }, [], { pipe: 99 }).ok)
          return { x, z, rot, sx, sz };
      }
    }
  throw new Error("no shore near the origin");
}

test("a pump only goes on water deep enough, a turbine only on dry land", () => {
  const w = shore();
  const { build, p, sent } = buildRig({ pump: 2, turbine: 1 });
  p.state.x = w.sx;
  p.state.z = w.sz;
  build.handle(p, { t: "build", item: "pump", x: w.sx, z: w.sz, rot: 0 });
  expect(sent.at(-1)).toEqual({ t: "built", ok: false, reason: "Debe ir en el agua" });
  build.handle(p, { t: "build", item: "turbine", x: w.x, z: w.z, rot: 0 });
  expect(sent.at(-1)).toEqual({ t: "built", ok: false, reason: "No se puede construir en el agua" });
  build.handle(p, { t: "build", item: "pump", x: w.x, z: w.z, rot: w.rot });
  expect(sent.at(-1)).toEqual({ t: "built", ok: true });
  expect([...build.machines.all.values()].map((m) => m.type)).toEqual(["pump"]);
});

test("generators and turbines in one network each give their own output, sharing the load", () => {
  const { build } = buildRig();
  const m = build.machines;
  const gen = m.add("generator", 0, 0, 0, 0, null);
  const tur = m.add("turbine", 20, 0, 0, 0, null);
  gen.fuel.coal = 10;
  tur.fuel.coal = 10;
  tur.water = 30;
  m.addCable(gen.id, tur.id, 5);
  const ex = drills(build, 10, gen); // 900 kW of the 960 available
  run(build, 2, empty(ex));
  expect(networkStats([gen, tur, ...ex]).capacityKW).toBe(960);
  expect(ex.every((e) => e.working)).toBe(true);
  expect([gen.load, tur.load].map((l) => l.toFixed(2))).toEqual(["0.94", "0.94"]);
});

test("a turbine with coal but no water makes no power; once a pump fills its boiler, it starts", () => {
  const { build } = buildRig();
  const m = build.machines;
  const tur = m.add("turbine", 0, 0, 0, 0, null);
  tur.fuel.coal = 10;
  const ex = drills(build, 2, tur);
  run(build, 3, empty(ex));
  expect([tur.powered, tur.working, ex[0]?.working]).toEqual([false, false, false]);
  // A pump primed by a small generator on its own network.
  const pump = m.add("pump", -30, 0, 0, 0, null);
  const gen = m.add("generator", -30, 20, 0, 0, null);
  gen.fuel.branches = 5;
  m.addCable(gen.id, pump.id, 5);
  build.pipes.add(pump.id, tur.id, 30, 15);
  run(build, 5, empty(ex));
  expect([tur.powered, tur.working, ex[0]?.working]).toEqual([true, true, true]);
  expect(tur.water).toBeGreaterThan(5);
  expect(build.pipes.list()[0]?.flow ?? 0).toBeGreaterThan(0);
});

test("primed once, a turbine keeps its own pump running after the generator dies", () => {
  const { build } = buildRig();
  const m = build.machines;
  const pump = m.add("pump", -30, 0, 0, 0, null);
  const tur = m.add("turbine", 0, 0, 0, 0, null);
  const gen = m.add("generator", -30, 20, 0, 0, null);
  tur.fuel.coal = 20;
  gen.fuel.branches = 1;
  m.addCable(gen.id, pump.id, 5);
  m.addCable(tur.id, pump.id, 5);
  build.pipes.add(pump.id, tur.id, 30, 15);
  const ex = drills(build, 4, tur);
  run(build, 240, empty(ex)); // the branch (15 MJ) burns out after a couple of minutes
  expect(gen.powered).toBe(false);
  expect([pump.working, tur.working, ex.every((e) => e.working)]).toEqual([true, true, true]);
  expect(tur.water).toBeGreaterThan(20);
});

test("one pump (120 L/min) feeds two turbines (up to 60 L/min each) through a branching pipe support", () => {
  const { build } = buildRig();
  const m = build.machines;
  const pump = m.add("pump", -30, 0, 0, 0, null);
  const fork = m.add("pipe_support", -10, 0, 0, 0, null);
  const a = m.add("turbine", 0, -15, 0, 0, null);
  const b = m.add("turbine", 0, 15, 0, 0, null);
  for (const t of [a, b]) {
    t.fuel.coal = 40;
    t.water = 30;
    m.addCable(t.id, pump.id, 5);
  }
  m.addCable(a.id, b.id, 8);
  for (const [x, y] of [
    [pump, fork],
    [fork, a],
    [fork, b],
  ] as const)
    build.pipes.add(x.id, y.id, 20, 10);
  const ex = drills(build, 15, a); // 1395 kW + the pump's 45: both turbines near full load
  run(build, 300, empty(ex));
  expect([a.working, b.working, pump.working]).toEqual([true, true, true]);
  expect(a.load).toBeGreaterThan(0.95);
  expect(Math.min(a.water, b.water)).toBeGreaterThan(25);
  expect(Math.abs(a.water - b.water)).toBeLessThan(1);
  const flow = build.pipes.list()[0]?.flow ?? 0;
  expect(flow).toBeGreaterThan(1.8); // ~2 L/s: 1 L/s into each boiler
  expect(flow).toBeLessThanOrEqual(2.05);
});

test("pipes laid from a floating pump to shore supports come back whole, bare supports included", () => {
  const w = shore();
  const { build, p, sent } = buildRig({ pump: 1, pipe: 40 });
  p.state.x = w.sx;
  p.state.z = w.sz;
  build.handle(p, { t: "build", item: "pump", x: w.x, z: w.z, rot: w.rot });
  const pump = [...build.machines.all.values()].find((m) => m.type === "pump")!;
  build.handle(p, { t: "pipeSupport", from: pump.id, x: w.sx, z: w.sz });
  expect(sent.filter((m) => m.t === "piped").at(-1)).toMatchObject({ ok: true });
  const first = build.pipes.list()[0]!;
  expect(p.inventory.pipe).toBe(40 - first.cost - 1);
  // A second pipe can not leave the pump (one pipe max).
  build.handle(p, { t: "pipeSupport", from: pump.id, x: w.sx + 3, z: w.sz + 3 });
  expect(sent.filter((m) => m.t === "piped").at(-1)).toMatchObject({ ok: false });
  build.handle(p, { t: "unpipe", pipe: first.id });
  expect([build.pipes.all.size, build.machines.all.size, p.inventory.pipe]).toEqual([0, 1, 40]);
  build.handle(p, { t: "pipeSupport", from: pump.id, x: w.sx, z: w.sz });
  p.state.x = pump.x + 3; // within reach of the pump to take it down
  p.state.z = pump.z;
  build.handle(p, { t: "machine", id: pump.id, op: "dismantle" });
  expect([build.pipes.all.size, build.machines.all.size, p.inventory.pipe, p.inventory.pump]).toEqual([0, 0, 40, 1]);
});
