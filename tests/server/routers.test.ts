import { expect, test } from "bun:test";
import type { BuildSystem } from "../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../src/server/state/players";
import type { MachineState } from "../../src/shared/net/protocol";
import { buildRig } from "../support/buildRig";

const HALF_PI = Math.PI / 2;
const run = (build: BuildSystem, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) build.tick(0.1);
};
/** Lay a belt with the real rules; fail the test if they refuse it. */
const lay = (build: BuildSystem, p: ServerPlayer, a: MachineState, aPort: number, b: MachineState, bPort: number) => {
  const before = build.belts.all.size;
  build.handle(p, { t: "belt", a: a.id, aPort, b: b.id, bPort });
  expect([a.type, aPort, b.type, bPort, build.belts.all.size]).toEqual([a.type, aPort, b.type, bPort, before + 1]);
};
/**
 * A splitter (or merger) at the origin facing +Z; an extractor south of it
 * pointing its output at the back mouth; machines on the other three sides.
 * Splitter ports: 0 in (back, -Z), 1 out front (+Z), 2 out on +X, 3 out on -X.
 */
function splitterRig(inventory = { belt: 80 }) {
  const { build, p, sent } = buildRig(inventory);
  const m = build.machines;
  const ex = m.add("extractor", 0, -16, -HALF_PI, 30, null, "coal"); // output at (0.48, -12.8) facing +Z
  const sp = m.add("splitter", 0, 0, 0, 30, null);
  lay(build, p, ex, 0, sp, 0);
  return { build, p, sent, m, ex, sp };
}
const items = (s: MachineState) => Object.values(s.items).reduce((n, v) => n + (v ?? 0), 0);

test("a splitter shares one line evenly between three storages, in turn", () => {
  const { build, p, m, ex, sp } = splitterRig();
  const front = m.add("storage", 2.39, 13, 0, 30, null); // input (-X side) at (0, 13)
  const east = m.add("storage", 16, 0, 0, 30, null); // input at (13.6, 0) facing -X
  const west = m.add("storage", -16, 0, Math.PI, 30, null); // input at (-13.6, 0) facing +X
  lay(build, p, sp, 1, front, 0);
  lay(build, p, sp, 2, east, 0);
  lay(build, p, sp, 3, west, 0);
  ex.stored = 30;
  run(build, 60);
  expect([front, east, west].map((s) => s.items.coal ?? 0)).toEqual([10, 10, 10]);
});

test("a splitter skips a full output and keeps sharing between the others, never stalling", () => {
  const { build, p, m, ex, sp } = splitterRig();
  const full = m.add("storage", 2.39, 13, 0, 30, null);
  full.items = { logs: 600 };
  const east = m.add("storage", 16, 0, 0, 30, null);
  const west = m.add("storage", -16, 0, Math.PI, 30, null);
  lay(build, p, sp, 1, full, 0);
  lay(build, p, sp, 2, east, 0);
  lay(build, p, sp, 3, west, 0);
  ex.stored = 60;
  run(build, 90);
  const [a, b] = [east.items.coal ?? 0, west.items.coal ?? 0];
  const jammed = build.belts.at(sp.id, 1)?.items.length ?? 0;
  expect(jammed).toBeGreaterThan(5); // the full storage's belt filled up and stopped
  expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
  expect(a + b + jammed).toBe(60); // everything left the extractor and went somewhere
  expect(ex.stored).toBeLessThan(1);
});

test("one coal extractor through a splitter keeps two generators fed (third output left free)", () => {
  const { build, p, m, ex, sp } = splitterRig();
  const east = m.add("generator", 14, 0, -HALF_PI, 30, null); // intake at (12.4, -0.8) facing -X
  const west = m.add("generator", -14, 0, HALF_PI, 30, null); // intake at (-12.4, 0.8) facing +X
  lay(build, p, sp, 2, east, 0);
  lay(build, p, sp, 3, west, 0);
  ex.stored = 20;
  run(build, 40);
  expect([east.fuel.coal, west.fuel.coal]).toEqual([10, 10]);
});

test("a merger joins two lines into one, taking from each in turn, losing nothing", () => {
  const { build, p } = buildRig({ belt: 80 });
  const m = build.machines;
  const mg = m.add("merger", 0, 0, 0, 30, null); // ins: 0 back (-Z), 1 on +X, 2 on -X; 3 out front (+Z)
  const coal = m.add("extractor", 14, 0, Math.PI, 30, null, "coal"); // output at (10.8, 0.5) facing -X
  const ore = m.add("extractor", -14, 0, 0, 30, null); // output at (-10.8, -0.5) facing +X
  const st = m.add("storage", 2.39, 13, 0, 30, null);
  lay(build, p, coal, 0, mg, 1);
  lay(build, p, ore, 0, mg, 2);
  lay(build, p, mg, 3, st, 0);
  coal.stored = 30;
  ore.stored = 30;
  run(build, 30); // ~7 s down the input belts, ~8 s down the output one, then 2 items/s
  const mid = [st.items.coal ?? 0, st.items.ferrite_ore ?? 0];
  expect(mid[0]).toBeGreaterThan(10);
  expect(Math.abs((mid[0] ?? 0) - (mid[1] ?? 0))).toBeLessThanOrEqual(1);
  run(build, 40);
  expect(st.items).toEqual({ coal: 30, ferrite_ore: 30 });
  expect(build.belts.at(mg.id, 3)?.items).toEqual([]);
});

test("dismantling a splitter returns its kit, the item it held, its belts and what rides them", () => {
  const { build, p, m, ex, sp } = splitterRig({ belt: 80, splitter: 0 } as { belt: number });
  ex.stored = 4;
  run(build, 3);
  sp.items = { coal: 1 };
  const riding = build.belts.at(sp.id, 0)?.items.length ?? 0;
  const cost = build.belts.at(sp.id, 0)?.cost ?? 0;
  const belts = p.inventory.belt ?? 0;
  p.state.x = sp.x + 2;
  build.handle(p, { t: "machine", id: sp.id, op: "dismantle" });
  expect(m.all.has(sp.id)).toBe(false);
  expect(build.belts.all.size).toBe(0);
  expect(p.inventory).toMatchObject({ splitter: 1, belt: belts + cost, coal: 1 + riding });
  expect(items(ex)).toBe(0);
});
