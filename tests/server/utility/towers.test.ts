import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { MACHINES, STANDBY_TYPES } from "../../../src/shared/data/machines";
import { networkStats } from "../../../src/shared/rules/network";
import { roomSeed } from "../../../src/shared/util/math";
import { UTILITY } from "../../../src/shared/utility/catalog";
import { radarReveal, workingRadars } from "../../../src/shared/utility/radar";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { droneRig } from "../../support/droneRig";
import { createRoom } from "../../support/roomHarness";

test("a floodlight draws 30 kW and a radar tower 120 kW while on; paused (E), they draw nothing", () => {
  expect([MACHINES.floodlight.drawKW, MACHINES.radar_tower.drawKW]).toEqual([30, 120]);
  expect([STANDBY_TYPES.has("floodlight"), STANDBY_TYPES.has("radar_tower")]).toEqual([true, true]);
  const { build, gen, run, say } = droneRig();
  const light = build.machines.add("floodlight", 6, 0, 0, 0, null);
  const radar = build.machines.add("radar_tower", -8, 0, 0, 0, null);
  build.machines.addCable(gen.id, light.id, 2);
  build.machines.addCable(gen.id, radar.id, 2);
  run(2);
  expect([light.working, radar.working]).toEqual([true, true]);
  expect(networkStats([gen, light, radar]).demandKW).toBe(150);
  say({ t: "machine", id: radar.id, op: "toggle_standby" });
  run(1);
  expect([light.working, radar.working, radar.standby]).toEqual([true, false, true]);
  expect(networkStats([gen, light, radar]).demandKW).toBe(30);
  say({ t: "machine", id: light.id, op: "toggle_standby" });
  run(1);
  expect(networkStats([gen, light, radar]).demandKW).toBe(0);
  const burn = gen.burn;
  run(10);
  expect(gen.burn).toBe(burn); // nothing on the line: no fuel burned
  say({ t: "machine", id: light.id, op: "toggle_standby" });
  run(1);
  expect(light.working).toBe(true);
});

test("without power a tower does not work (an unwired radar reveals nothing)", () => {
  const { build, run } = droneRig();
  const radar = build.machines.add("radar_tower", 40, 0, 0, 0, null);
  run(2);
  expect([radar.working, workingRadars([radar])]).toEqual([false, []]);
});

test("a working radar reveals every deposit (titanium and uranium too) and uncollected core within 240 m", () => {
  const world = new WorldGen(roomSeed("radar"));
  const R = UTILITY.RADAR_RADIUS;
  expect(R).toBe(240);
  const at = world.uranium; // the uranium field is somewhere out there: a radar beside it finds it
  const seen = radarReveal(world, [at], new Set());
  const ids = new Set(seen.deposits.map((d) => d.id));
  expect([...ids].length).toBe(seen.deposits.length); // each once
  expect(seen.deposits.some((d) => d.type === "uranium")).toBe(true);
  for (const d of world.depositsNear(at.x, at.z, R + 60))
    expect([d.id, ids.has(d.id)]).toEqual([d.id, Math.hypot(d.x - at.x, d.z - at.z) <= R]);
  // A titanium field somewhere: a radar on it shows it.
  const ti = [...Array(40).keys()]
    .flatMap((k) => world.depositsNear(Math.cos(k) * 120 * (1 + k / 4), Math.sin(k) * 120 * (1 + k / 4), 200))
    .find((d) => d.type === "titanium");
  if (!ti) throw new Error("no titanium found");
  expect(radarReveal(world, [{ x: ti.x + 200, z: ti.z }], new Set()).deposits.map((d) => d.id)).toContain(ti.id);
  // Cores: shown until collected; two radars overlapping count each core once.
  const core = world.cores.ring[0]!;
  const near = { x: core.x + 100, z: core.z };
  const two = radarReveal(world, [near, { x: core.x - 100, z: core.z }], new Set());
  expect(two.cores.filter((c) => c.id === core.id).length).toBe(1);
  expect(radarReveal(world, [near], new Set([core.id])).cores.map((c) => c.id)).not.toContain(core.id);
  expect(radarReveal(world, [{ x: core.x + R + 5, z: core.z }], new Set()).cores.map((c) => c.id)).not.toContain(
    core.id,
  );
  expect(radarReveal(world, [], new Set())).toEqual({ deposits: [], cores: [] });
});

test("v18 saves floodlights and radar towers (paused or not); saves from v1 to v17 still load", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(18);
  expect(LOADABLE_VERSIONS.slice(0, 18)).toEqual([...Array(18).keys()].map((i) => i + 1));
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  sim.add("floodlight", 6, 0, 0, 30, null);
  const radar = sim.add("radar_tower", -10, 0, 0, 30, null);
  radar.standby = true;
  const m = sim.save();
  const blank = { deposits: [], branches: [], felled: [], players: {} };
  store.save("torres", JSON.parse(JSON.stringify({ v: SAVE_VERSION, ...blank, ...m })));
  const back = createRoom("torres", store, {});
  const welcome = back.join("Ana").last("welcome")!;
  expect(welcome.machines.map((x) => [x.type, x.standby ?? false])).toEqual([
    ["floodlight", false],
    ["radar_tower", true],
  ]);
  back.room.save();
  expect(store.load("torres")?.v).toBe(SAVE_VERSION);
  back.room.dispose();
  const old = new MachineSim();
  old.add("storage", 6, 0, 0, 30, null);
  for (let v = 1; v <= 17; v++) {
    store.save(`v${v}`, JSON.parse(JSON.stringify({ v, ...blank, ...old.save() })));
    const room = createRoom(`v${v}`, store, {});
    const w = room.join("Bea").last("welcome")!;
    expect([v, w.machines.map((x) => x.type), w.chat.length]).toEqual([v, ["storage"], 0]);
    room.room.dispose();
  }
});
