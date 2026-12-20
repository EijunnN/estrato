import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { type RoomSave, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { REFUEL, refuel } from "../../../src/server/petro/refuel";
import type { RoverState } from "../../../src/shared/vehicles/rover";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { petroRig } from "../../support/petro/rig";
import { createRoom, testKey } from "../../support/roomHarness";

test("two operators share one refinery: recipes, valves and locks reach both, and nothing is duplicated", async () => {
  const sim = new MachineSim();
  const cracker = sim.add("cracker", 6, 0, 0, 30, null);
  const valve = sim.add("flow_valve", 2, 5, 0, 30, null);
  const tank = sim.add("tank2", -5, 2, 0, 30, null);
  Object.assign(tank, { water: 500, fluid: "fuel" });
  const m = sim.save();
  const store = new RoomStore(":memory:");
  store.save("duo", {
    ...{ v: SAVE_VERSION, deposits: [], branches: [], felled: [], belts: [], pipes: [], ...m },
    players: { [testKey("Ben")]: { catalyst: 5 } },
    operators: { [testKey("Ben")]: "Ben" },
    next: { ...m.next, belt: 1, pipe: 1 },
  } as RoomSave);
  const r = createRoom("duo", store);
  const world = new WorldGen(r.room.seed);
  const [ana, ben] = [r.join("Ana"), r.join("Ben")];
  for (const s of [ana, ben]) r.moveTo(s, world, 2, 2);
  const seen = (s: typeof ana, id: number) =>
    s
      .all("machines")
      .flatMap((x) => x.list)
      .findLast((x) => x.id === id);
  // Ana picks the recipe and locks the tank; Ben sets the valve and loads the catalyst he carries.
  r.send(ana, { t: "machine", id: cracker.id, op: "recipe", recipe: "crack_catalytic" });
  r.send(ana, { t: "machine", id: tank.id, op: "lock", recipe: "fuel" });
  r.send(ben, { t: "machine", id: valve.id, op: "limit", count: 240 });
  r.send(ben, { t: "machine", id: cracker.id, op: "load", item: "catalyst" });
  // Water may not be locked into a tank that holds fuel: only Ben is told.
  r.send(ben, { t: "machine", id: tank.id, op: "lock", recipe: "water" });
  await Bun.sleep(900);
  for (const s of [ana, ben]) {
    expect(seen(s, cracker.id)).toMatchObject({ recipe: "crack_catalytic", input: { catalyst: 5 } });
    expect(seen(s, valve.id)?.limit).toBe(240);
    expect(seen(s, tank.id)).toMatchObject({ lock: "fuel", water: 500 });
  }
  expect(ben.inventory().catalyst ?? 0).toBe(0);
  expect(ben.all("built").filter((b) => !b.ok)).toHaveLength(1);
  expect(ana.all("built").filter((b) => !b.ok)).toHaveLength(0);
  // Ben drops out and comes back with what he had: no catalyst came back with him.
  r.leave(ben);
  const ben2 = r.join("Ben");
  expect(ben2.last("welcome")?.inventory.catalyst ?? 0).toBe(0);
  // Ana takes the plant down: the five catalysts are hers now, and there are still five in the world.
  r.send(ana, { t: "machine", id: cracker.id, op: "dismantle" });
  await Bun.sleep(200);
  expect([ana.inventory().catalyst, ana.inventory().cracker]).toEqual([5, 1]);
  expect(ben2.last("unmachine")?.id).toBe(cracker.id);
  r.room.save();
  r.room.dispose();
  const saved = store.load("duo")!;
  expect(saved.machines.map((x) => x.type).sort()).toEqual(["flow_valve", "tank2"]);
  const held = Object.values(saved.players).reduce((n, inv) => n + (inv.catalyst ?? 0), 0);
  expect(held).toBe(5);
  store.close();
});

test("a refuelling station fills the Rover parked beside it, with power, from its pipe's fuel", () => {
  const { build, put, power } = petroRig();
  const station = put("fuel_station");
  station.fluids = { fuel: 200 };
  const rover = { id: 1, x: station.x + 4, z: station.z, speed: 0, fuelMJ: 0, fuel: {}, trunk: {} } as RoverState;
  const far = { ...rover, id: 2, x: station.x + 60 } as RoverState;
  const hover = { ...rover, id: 3, kind: "hover" } as RoverState;
  const published: number[] = [];
  const serve = () =>
    refuel(
      build.machines.all.values(),
      [far, hover, rover],
      (id) => build.machines.touch(id),
      (r) => published.push(r.id),
    );
  // No power: it sees the Rover and asks for power, but pumps nothing.
  for (let i = 0; i < 20; i++) {
    serve();
    build.tick(0.1);
  }
  expect([station.recharge, rover.fuelMJ, station.fluids.fuel]).toEqual([1, 0, 200]);
  power(station);
  for (let i = 0; i < 100; i++) {
    serve();
    build.tick(0.1);
  }
  // 4 L/s for ten seconds, each litre worth four times what it gives a boiler: 40 L, 384 MJ.
  expect(200 - (station.fluids.fuel ?? 0)).toBeCloseTo(40, 0);
  expect(rover.fuelMJ).toBeCloseTo((200 - (station.fluids.fuel ?? 0)) * 2.4 * REFUEL.ENGINE, 6);
  expect([far.fuelMJ, hover.fuelMJ, published.includes(1)]).toEqual([0, 0, true]);
  // Turbofuel takes it further on the same litres, and a full tank stops the pump.
  station.fluids = { turbofuel: 300 };
  for (let i = 0; i < 2000; i++) {
    serve();
    build.tick(0.1);
  }
  expect(rover.fuelMJ).toBeCloseTo(REFUEL.FULL, 0);
  expect([station.recharge, station.working]).toEqual([0, false]);
  expect(300 - (station.fluids.turbofuel ?? 0)).toBeCloseTo((REFUEL.FULL - 384) / (4 * REFUEL.ENGINE), 0);
});
