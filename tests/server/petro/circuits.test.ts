import { expect, test } from "bun:test";
import { fluidLookup } from "../../../src/shared/refining/fluidNet";
import { MIX_REASON } from "../../../src/shared/refining/fluids";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { census, petroRig, run } from "../../support/petro/rig";

const flat = { height: () => 0 };

test("a cracker's flanges are separate circuits: fuel oil and water in, three products out, never mixed", () => {
  const { build, put, pipe, power } = petroRig();
  const oil = put("tank2");
  const pump = put("pump");
  const cracker = put("cracker");
  const outs = [put("tank2"), put("tank2"), put("tank2")];
  Object.assign(oil, { water: 4000, fluid: "heavy_oil" });
  pipe(oil, cracker, 0, 0);
  pipe(pump, cracker, undefined, 1);
  for (const [i, tank] of outs.entries()) pipe(cracker, tank, 2 + i, 0);
  power(pump, cracker);
  run(build, 120);
  expect(outs.map((x) => x.fluid)).toEqual(["naphtha", "gas", "wastewater"]);
  expect(build.pipes.list().map((p) => p.fluid)).toEqual(["heavy_oil", "water", "naphtha", "gas", "wastewater"]);
  // 8 fuel oil + 4 water → 5 naphtha + 2 gas + 2 wastewater per cycle: what left the oil tank is all accounted for.
  const cycles = outs[1]!.water + (cracker.fluids?.gas ?? 0);
  expect(cycles / 2).toBeGreaterThanOrEqual(8);
  expect(4000 - oil.water - (cracker.fluids?.heavy_oil ?? 0)).toBeCloseTo((cycles / 2) * 8, 6);
  expect(outs[0]!.water + (cracker.fluids?.naphtha ?? 0)).toBeCloseTo((cycles / 2) * 5, 6);
  // The lookup both sides use tells each flange's fluid apart, and a pipe that would mix two is refused.
  const lookup = () => fluidLookup(build.machines.all.values(), build.pipes.all.values());
  expect([0, 1, 2, 3, 4].map((slot) => lookup()(cracker.id, slot))).toEqual([
    ...(["heavy_oil", "water", "naphtha", "gas", "wastewater"] as const),
  ]);
  const spare = put("pump");
  for (const p of build.pipes.list().slice(0, 2)) build.pipes.remove(p.id); // free both inlets
  const check = (bSlot: number) =>
    checkPipe(flat, spare, cracker, build.pipes.all.values(), { pipe: 99 }, 0, lookup(), undefined, 1, { bSlot });
  expect(check(0)).toMatchObject({ ok: false, reason: MIX_REASON() });
  expect(check(1)).not.toMatchObject({ reason: MIX_REASON() });
});

test("volume is conserved: what moves between tanks, through valves and a distributor, is never made nor lost", () => {
  const { build, put, pipe } = petroRig();
  const from = put("tank3");
  const valve = put("flow_valve");
  const split = put("fluid_splitter");
  const ends = [put("tank2"), put("tank2"), put("tank2")];
  Object.assign(from, { water: 30_000, fluid: "naphtha" });
  valve.limit = 600;
  pipe(from, valve, 0, 0);
  pipe(valve, split, 1, 0);
  for (const [i, tank] of ends.entries()) pipe(split, tank, 1 + i, 0);
  const before = census(build);
  run(build, 90);
  expect(census(build).naphtha).toBeCloseTo(before.naphtha, 6);
  // 600 L/min through the valve for 90 s, and not a litre more.
  expect(30_000 - from.water).toBeCloseTo(900, 3);
  // The distributor fills its outlets in order: front first, the others only with what the first cannot take.
  expect(ends.map((x) => Math.round(x.water))).toEqual([900, 0, 0]);
});

test("a distributor passes on what its first outlet cannot take, and a check valve never lets fluid back", () => {
  const { build, put, pipe } = petroRig();
  const from = put("tank2");
  const split = put("fluid_splitter");
  const small = put("fluid_tank"); // 300 L, 8 L/s
  const next = put("tank2");
  const last = put("tank2");
  Object.assign(from, { water: 6000, fluid: "fuel" });
  pipe(from, split, 0, 0);
  pipe(split, small, 1);
  pipe(split, next, 2, 0);
  pipe(split, last, 3, 0);
  run(build, 20);
  // The front outlet takes its 8 L/s; the rest of the 40 L/s goes to the second, nothing reaches the third.
  expect([Math.round(small.water), Math.round(next.water), last.water]).toEqual([160, 640, 0]);
  // Back the other way nothing moves: the distributor's and the valve's insides run one way.
  const { build: b2, put: put2, pipe: pipe2 } = petroRig();
  const full = put2("tank2");
  const valve = put2("check_valve");
  const empty = put2("fluid_tank");
  Object.assign(full, { water: 5000, fluid: "water" });
  pipe2(empty, valve, undefined, 0);
  pipe2(valve, full, 1, 0);
  run(b2, 30);
  expect([full.water, empty.water]).toEqual([5000, 0]);
  expect(b2.pipes.list().every((p) => p.flow === 0)).toBe(true);
  // Turned the right way round it flows, and the pipes say which way.
  b2.pipes.remove(b2.pipes.list()[1]!.id);
  b2.pipes.remove(b2.pipes.list()[0]!.id);
  pipe2(full, valve, 0, 0);
  pipe2(empty, valve, undefined, 1);
  run(b2, 10);
  expect(Math.round(empty.water)).toBe(80);
  expect(b2.pipes.list().map((p) => [p.flow > 0, !!p.rev])).toEqual([
    [true, false],
    [true, true],
  ]);
});

test("a crossing and a rack carry independent lines through one piece", () => {
  const { build, put, pipe } = petroRig();
  const [pump, well] = [put("pump"), put("oil_pump")];
  const [cross, rack] = [put("pipe_cross"), put("pipe_rack")];
  const [a, b] = [put("tank2"), put("tank2")];
  pump.water = 30;
  well.water = 30;
  pipe(pump, cross, undefined, 0);
  pipe(cross, rack, 1, 0);
  pipe(rack, a, 1, 0);
  pipe(well, cross, undefined, 2);
  pipe(cross, rack, 3, 2);
  pipe(rack, b, 3, 0);
  run(build, 20);
  expect([a.fluid, b.fluid]).toEqual(["water", "crude"]);
  for (const [got, want] of [
    [a.water, 30],
    [b.water, 30],
    [pump.water, 0],
    [well.water, 0],
  ] as const)
    expect(got).toBeCloseTo(want, 9);
  expect(build.pipes.list().map((p) => p.fluid)).toEqual(["water", "water", "water", "crude", "crude", "crude"]);
});
