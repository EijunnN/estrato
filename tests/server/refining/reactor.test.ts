import { expect, test } from "bun:test";
import { accept, takesKind } from "../../../src/server/belts/beltIo";
import { MIN_WATER } from "../../../src/server/machines/MachineSim";
import type { ServerPlayer } from "../../../src/server/state/players";
import { HazardSystem } from "../../../src/server/survival/HazardSystem";
import type { MachineState, ServerMsg } from "../../../src/shared/net/protocol";
import { emptyGear } from "../../../src/shared/net/survivalMsgs";
import { networkStats } from "../../../src/shared/rules/network";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { drills, empty, run } from "../../support/refineRig";

/** A reactor with rods and a full cooling tank, and `n` drills (90 kW each) on its network. */
function reactor(n: number) {
  const { build, p, sent } = buildRig({ coal: 5, fuel_rod: 2 });
  const r = build.machines.add("reactor", 6, 0, 0, 0, null);
  r.fuel.fuel_rod = 2;
  r.water = 60;
  const ex = drills(build, n, r);
  return { build, p, sent, r, ex };
}

test("the reactor burns fuel rods and nothing else; generators never take rods", () => {
  const { build, p, r } = reactor(0);
  const gen = build.machines.add("generator", -20, 0, 0, 0, null);
  expect([takesKind(r, "coal"), takesKind(r, "fuel_rod"), takesKind(gen, "fuel_rod")]).toEqual([false, true, false]);
  expect(accept(r, "fuel_rod")).toBe(true);
  build.handle(p, { t: "machine", id: r.id, op: "fuel", item: "coal" });
  build.handle(p, { t: "machine", id: r.id, op: "fuel", item: "fuel_rod" });
  expect([r.fuel.coal, r.fuel.fuel_rod, p.inventory.coal]).toEqual([undefined, 5, 5]);
});

test("3 MW at full load, boiling 4 L/s of cooling water", () => {
  const { build, r, ex } = reactor(32); // 2880 kW
  run(build, 5, empty(ex));
  expect(networkStats([r, ...ex]).capacityKW).toBe(3000);
  expect([r.working, ex.every((e) => e.working)]).toEqual([true, true]);
  expect(60 - r.water).toBeCloseTo(4 * (2880 / 3000) * 5, 0); // ~19 L in 5 s
});

test("without cooling water the reactor shuts down safely: no power, no rod burned", () => {
  const { build, r, ex } = reactor(4);
  r.water = MIN_WATER / 2;
  run(build, 3, empty(ex));
  expect([r.powered, r.working, r.burn, r.fuel.fuel_rod, ex[0]?.working]).toEqual([false, false, 0, 2, false]);
  r.water = 60; // pipes bring water back: it starts again
  run(build, 1, empty(ex));
  expect([r.powered, r.working, ex[0]?.working]).toEqual([true, true, true]);
});

test("a working reactor is radiactive within 18 m: harmful without a respirator, harmless with one", () => {
  const world = new WorldGen(5);
  const core = { type: "reactor", x: 0, z: 0, working: true } as MachineState;
  const sent: ServerMsg[] = [];
  const p = {
    ...{ info: { id: 1, name: "Ana", hue: 0 }, joined: true, inventory: {}, gear: emptyGear(), hp: 100 },
    state: { x: 10, y: world.height(10, 0), z: 0, yaw: 0, pitch: 0, flags: 0 },
  } as ServerPlayer;
  const hazards = new HazardSystem(
    world,
    (_, m) => sent.push(m),
    () => [core],
  );
  for (let t = 0; t < 1; t += 0.05) hazards.tick([p], 0.05);
  expect(p.hp).toBeLessThan(85);
  expect(sent.at(-1)).toMatchObject({ t: "health", toxic: false, filtered: false, radiation: true });
  p.gear.face = "respirator";
  const hurt = p.hp;
  for (let t = 0; t < 1; t += 0.05) hazards.tick([p], 0.05);
  expect(p.hp).toBeGreaterThan(hurt);
  expect(sent.at(-1)).toMatchObject({ filtered: true, radiation: true });
  core.working = false; // shut down: no aura
  p.gear.face = null;
  for (let t = 0; t < 0.5; t += 0.05) hazards.tick([p], 0.05);
  expect(sent.at(-1)).toEqual({ t: "health", hp: Math.ceil(p.hp), toxic: false, filtered: false });
});
