import { expect, test } from "bun:test";
import { routePath, supportSpot } from "../../../src/shared/routing/route";
import { BEND_RADIUS, straightPath } from "../../../src/shared/routing/straightPath";
import type { PortEnd } from "../../../src/shared/rules/beltCurve";
import { BELT, beltCost, checkBelt, portEnd } from "../../../src/shared/rules/belts";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { powered, run } from "../../support/refineRig";

const flat = { height: () => 0 };
const at = (x: number, z: number, dx: number, dz: number): PortEnd => ({ x, y: 1, z, dx, dz });

test("a 90° route runs straight out of each mouth and turns on rounded bends", () => {
  const A = at(0, 0, 1, 0);
  expect(straightPath(A, at(10, 0, -1, 0), flat)?.length).toBeCloseTo(10, 6); // face to face: straight
  const z = straightPath(A, at(10, 4, -1, 0), flat); // offset: a Z, two bends
  const quarter = (Math.PI / 2) * BEND_RADIUS;
  expect(z?.length).toBeGreaterThan(10 + 4 - 4 * BEND_RADIUS + 2 * quarter * 0.9);
  expect(z?.length).toBeLessThan(14);
  // The first run is square with the mouth: every point before the bend stays on its line.
  const early = z?.points.filter((p) => p.x < 5 - BEND_RADIUS - 0.01) ?? [];
  expect(early.length).toBeGreaterThan(4);
  expect(early.every((p) => Math.abs(p.z) < 1e-9)).toBe(true);
  expect(straightPath(A, at(8, 6, 0, -1), flat)).not.toBeNull(); // an L into a side mouth
  expect(straightPath(A, at(8, 6, 0, 1), flat)).toBeNull(); // that mouth faces away: no square route
  expect(straightPath(A, at(-6, 2, -1, 0), flat)).toBeNull(); // behind the mouth
});

test("a support aimed near the mouth's line lands on it, square with it", () => {
  const from = at(0, 0, 1, 0);
  expect(supportSpot(from, 9, 0.8, "straight")).toEqual({ x: 9, z: 0, rot: Math.PI / 2 });
  const side = supportSpot(from, 3, 7, "straight"); // aimed more to the side: it turns across
  expect([side.x, side.z, side.rot]).toEqual([3, 7, 0]);
  expect(supportSpot(from, 9, 0.8).z).toBe(0.8); // a curve's goes where aimed
});

test("a 90° belt measures the same on client and server and carries items through its bends", () => {
  const world = new WorldGen(5);
  const { build, p, sent } = buildRig({ belt: 40 });
  const a = build.machines.add("storage", 0, -6, 0, 0, null);
  const b = build.machines.add("storage", 14, 3, 0, 0, null);
  a.items = { coal: 6 };
  const check = checkBelt(world, a, 1, b, 0, [], p.inventory, 0, 1, "straight");
  build.handle(p, { t: "belt", a: a.id, aPort: 1, b: b.id, bPort: 0, style: "straight" });
  const belt = [...build.belts.all.values()][0];
  expect(sent.find((m) => m.t === "belted")).toMatchObject({ ok: true });
  // What the client draws (Belts.pathBetween): the same shared route from the same two mouths.
  const A = portEnd(a, 1, world) as PortEnd;
  const B = portEnd(b, 0, world) as PortEnd;
  const drawn = routePath(A, B, world, "straight");
  expect(check.ok && [belt?.length, belt?.cost, belt?.style]).toEqual([
    drawn?.length,
    beltCost(drawn?.length ?? 0),
    "straight",
  ]);
  expect(p.inventory.belt).toBe(40 - (belt?.cost ?? 0));
  expect(drawn && drawn.slope <= BELT.MAX_SLOPE).toBe(true);
  run(build, 30);
  expect([a.items.coal ?? 0, b.items.coal]).toEqual([0, 6]);
});

test("water flows through a 90° pipe", () => {
  const { build, p, sent } = buildRig({ pipe: 40 });
  const pump = build.machines.add("pump", 0, 0, 0, 0, null);
  pump.y = new WorldGen(5).height(0, 0); // on a dock at the shore: its flange level with the ground
  const tank = build.machines.add("fluid_tank", 6, 14, 0, 0, null); // ahead and to the side: an L
  powered(build, pump);
  build.handle(p, { t: "pipe", a: pump.id, b: tank.id, style: "straight" });
  expect(sent.find((m) => m.t === "piped")).toMatchObject({ ok: true });
  const pipe = [...build.pipes.all.values()][0];
  expect(pipe?.style).toBe("straight");
  run(build, 40);
  expect([tank.fluid, tank.water > 10]).toEqual(["water", true]);
});
