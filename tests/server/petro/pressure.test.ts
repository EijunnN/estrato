import { expect, test } from "bun:test";
import { diagnosis } from "../../../src/shared/control/status";
import { limit } from "../../../src/shared/hydraulics/lines";
import { t } from "../../../src/shared/i18n/t";
import type { MachineState } from "../../../src/shared/net/protocol";
import { petroRig, run } from "../../support/petro/rig";

/** Keep a well's buffer full, as if it never stopped pumping. */
const gushing = (well: MachineState) => () => {
  well.water = 300;
};

test("a well pushes its crude 12 m up and no higher; a powered pressure pump lifts it the rest of the way", () => {
  const { build, put, pipe, power } = petroRig();
  const well = put("oil_pump", 0);
  const near = put("tank2", 10);
  const high = put("tank2", 30);
  pipe(well, near, undefined, 0);
  pipe(well, high, undefined, 0);
  run(build, 10, gushing(well));
  expect(near.water).toBeCloseTo(40, 6); // all of its 2 × 2 L/s
  expect(high.water).toBe(0);
  expect(diagnosis(high)).toBe(t("petro.noPressure"));
  expect(diagnosis(near)).toBeUndefined();
  // A pressure pump on the line, without power, changes nothing; with power it lifts 24 m above itself.
  build.pipes.remove(build.pipes.list()[1]!.id);
  const pump = put("booster", 8);
  pipe(well, pump, undefined, 0);
  pipe(pump, high, 1, 0);
  run(build, 5, gushing(well));
  expect(high.water).toBe(0);
  power(pump);
  run(build, 10, gushing(well));
  expect(high.water).toBeGreaterThan(15);
  expect([high.dry, diagnosis(high)]).toEqual([undefined, undefined]);
  // Too high even for the pump: 24 m above its 8 m is not 60. The line is moved up to a tank on a tower.
  build.pipes.remove(build.pipes.list().at(-1)!.id);
  const top = put("tank2", 60);
  pipe(pump, top, 1, 0);
  run(build, 5, gushing(well));
  expect([top.water, top.dry]).toEqual([0, true]);
});

test("fluid comes down from a height freely, and the networks older than pressure climb as they always did", () => {
  const { build, put, pipe, power } = petroRig();
  const well = put("oil_pump", 40);
  const bottom = put("tank2", 0);
  pipe(well, bottom, undefined, 0);
  run(build, 5, gushing(well));
  expect(bottom.water).toBeCloseTo(20, 6);
  // A water pump at sea level still feeds a turbine and one of the first tanks on a hill 80 m above it.
  const pump = put("pump", 0);
  const turbine = put("turbine", 80);
  const old = put("fluid_tank", 80);
  const fork = put("pipe_support", 40);
  pipe(pump, fork);
  pipe(fork, turbine);
  pipe(fork, old);
  power(pump);
  run(build, 30);
  expect(Math.round(turbine.water)).toBe(30);
  expect(old.water).toBeGreaterThan(20);
  expect([turbine.dry, old.dry]).toEqual([undefined, undefined]);
});

test("pipes keep their capacities, a narrow one is the bottleneck, and a valve sets the flow of its branch", () => {
  expect([1, 2, 3, 4].map((g) => limit(g as 1) * 60)).toEqual([300, 600, 1200, 2400]);
  const { build, put, pipe } = petroRig();
  const platform = put("oil_platform");
  const [wide, narrow, valved] = [put("tank3"), put("tank3"), put("tank3")];
  const valve = put("flow_valve");
  pipe(platform, wide, 0, 0, 4);
  pipe(platform, narrow, 1, 0, 1);
  pipe(platform, valve, 2, 0, 4);
  pipe(valve, valved, 1, 0, 4);
  valve.limit = 120;
  run(build, 60, gushing(platform));
  // Mk.1 carries 300 L/min whatever is at its ends, the valve's branch gets its 120, and the wide line the rest of
  // the 2,400 L/min a platform's manifold lets out.
  expect([Math.round(narrow.water), Math.round(valved.water), Math.round(wide.water)]).toEqual([300, 120, 1980]);
  expect(build.pipes.list()[1]).toMatchObject({ flow: 5, fluid: "crude" });
  expect(valve.flow).toBe(2);
  // The valve is opened wide or closed down from its page, to the steps it knows.
  const { build: b, p } = petroRig();
  const v = b.machines.add("flow_valve", 2, 2, 0, 0, null);
  b.handle(p, { t: "machine", id: v.id, op: "limit", count: 480 });
  expect(v.limit).toBe(480);
  b.handle(p, { t: "machine", id: v.id, op: "limit", count: 481 });
  expect(v.limit).toBeUndefined();
});
