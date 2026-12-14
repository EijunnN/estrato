import { expect, test } from "bun:test";
import { blankMachine } from "../../../src/server/machines/consumers";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { recharge, steer } from "../../../src/server/vehicles/hoverOps";
import { WORLD } from "../../../src/shared/data/constants";
import { MACHINES } from "../../../src/shared/data/machines";
import { HOVER, hoverSurface, NO_CHARGE, stepHover } from "../../../src/shared/vehicles/hover";
import { parked, type RoverState } from "../../../src/shared/vehicles/rover";
import { type Road, surface } from "../../../src/shared/vehicles/roverPhysics";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom, testKey } from "../../support/roomHarness";

const world = new WorldGen(7);
const road = (more: Partial<Road> = {}): Road => ({
  world,
  structures: [],
  machines: [],
  rovers: [],
  felled: () => true,
  ...more,
});
const hover = (x: number, z: number, more: Partial<RoverState> = {}): RoverState => ({
  ...{ id: 1, x, y: 0, z, yaw: 0, pitch: 0, roll: 0, hue: 0, lights: false, fuel: {}, fuelMJ: HOVER.TANK, trunk: {} },
  ...parked,
  kind: "hover",
  ...more,
});
/** The first spot along +x where the ground is this far under the sea (a lake to cross). */
function lake(depth = 1.5) {
  for (let x = 0; x < 6000; x += 6)
    for (let z = -600; z <= 600; z += 60) if (world.height(x, z) < WORLD.SEA_LEVEL - depth) return { x, z };
  throw new Error("no lake in this seed");
}
const keys = { gas: 0, turn: 0, lift: 0, brake: false, boost: false };

test("it floats over water where a Rover sinks, at the height the pilot holds, within its limits", () => {
  const at = lake();
  expect(surface(road(), { id: 1, ...at, y: WORLD.SEA_LEVEL, yaw: 0 }).reason).toBe("Agua profunda");
  const g = hoverSurface(road(), { id: 1, ...at, y: WORLD.SEA_LEVEL + 1, yaw: 0 });
  expect([g.reason, g.y]).toEqual([undefined, WORLD.SEA_LEVEL + HOVER.MIN_ALT]);
  const r = hover(at.x, at.z, { y: g.y });
  for (let i = 0; i < 240; i++) stepHover(r, road(), 1 / 60, { ...keys, lift: 1 });
  expect([r.alt, r.y]).toEqual([HOVER.MAX_ALT, expect.closeTo(WORLD.SEA_LEVEL + HOVER.MAX_ALT, 1)]); // limited climb
  for (let i = 0; i < 600; i++) stepHover(r, road(), 1 / 60, { ...keys, lift: -1 });
  expect(r.alt).toBe(HOVER.MIN_ALT);
});

test("it accelerates smoothly to its top speed, boosts past it, banks into turns and brakes hard", () => {
  const at = lake(3); // open water: nothing in the way
  const r = hover(at.x, at.z, { y: WORLD.SEA_LEVEL + HOVER.MIN_ALT });
  const d = road();
  const run = (seconds: number, k: Partial<typeof keys>) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      const [x, z] = [r.x, r.z];
      if (stepHover(r, d, 1 / 60, { ...keys, ...k })) Object.assign(r, { x, z, speed: 0 }); // shore: stay on the lake
      if (world.height(r.x, r.z) > WORLD.SEA_LEVEL - 0.5) Object.assign(r, { x: at.x, z: at.z });
    }
  };
  run(1, { gas: 1 });
  expect(r.speed).toBeCloseTo(HOVER.ACCEL, 0);
  run(4, { gas: 1 });
  expect(r.speed).toBe(HOVER.TOP);
  run(0.5, { gas: 1, turn: 1 });
  expect(r.roll).toBeLessThan(-0.15); // leaning into a left turn
  run(3, { gas: 1, boost: true });
  expect(r.speed).toBe(HOVER.BOOST);
  run(1, { brake: true });
  expect(r.speed).toBeLessThanOrEqual(HOVER.BOOST - HOVER.BRAKE + 0.5);
  run(2, { brake: true });
  expect([r.speed, r.braking]).toEqual([0, true]);
});

test("the server takes an honest move, spends charge by distance (more when boosting) and refuses a dishonest one", () => {
  const at = lake(3);
  const r = hover(at.x, at.z, { y: WORLD.SEA_LEVEL + HOVER.MIN_ALT, speed: 30 });
  const d = road();
  const move = (m: object) => ({ ...r, t: "rover_drive" as const, alt: HOVER.MIN_ALT, ...m });
  expect(steer(r, move({ z: r.z - 3, speed: 30 }), d, 0.1)).toBeUndefined();
  expect(r.fuelMJ).toBeCloseTo(HOVER.TANK - 3 * HOVER.COST, 6);
  expect(steer(r, move({ z: r.z - 40 }), d, 0.1)).toBe("Movimiento inválido"); // teleporting
  expect(steer(r, move({ speed: 47 }), d, 0.1)).toBe("Movimiento inválido"); // pulling away too hard
  expect(steer(r, move({ alt: 20 }), d, 0.1)).toBe("Movimiento inválido"); // above its ceiling
  expect(steer(r, move({ z: r.z - 1, y: r.y - 5 }), d, 0.1)).toBe("Altura inválida"); // under the water
  r.speed = 46;
  const before = r.fuelMJ;
  expect(steer(r, move({ z: r.z - 4, speed: 47 }), d, 0.1)).toBeUndefined();
  expect(before - r.fuelMJ).toBeCloseTo(4 * HOVER.COST * HOVER.BOOST_COST, 6);
  r.fuelMJ = 0.01;
  expect(steer(r, move({ z: r.z - 3 }), d, 0.1)).toBe(NO_CHARGE());
  // A machine in the way stops it; its own station does not.
  const wall = blankMachine({ type: "storage", id: 9, x: r.x, z: r.z - 4, rot: 0, hue: 0, node: null });
  wall.y = WORLD.SEA_LEVEL; // standing on a deck at the water line
  r.fuelMJ = 100;
  r.speed = 20;
  expect(steer(r, move({ z: r.z - 2, speed: 20 }), road({ machines: [wall] }), 0.1)).toBe("Máquina en medio");
  expect(
    steer(r, move({ z: r.z - 2, speed: 20 }), road({ machines: [{ ...wall, type: "hover_pad" }] }), 0.1),
  ).toBeUndefined();
});

test("a station charges the hover parked over it with the power its network gave, and nothing else", () => {
  const pad = blankMachine({ type: "hover_pad", id: 5, x: 10, z: 10, rot: 0, hue: 0, node: null });
  const mine = hover(10.5, 10, { fuelMJ: 0 });
  const away = hover(40, 10, { id: 2, fuelMJ: 0 });
  const rover: RoverState = { ...hover(10, 10.5, { id: 3, fuelMJ: 0 }), kind: undefined };
  const touched: number[] = [];
  const sent: number[] = [];
  const tick = () =>
    recharge(
      [pad],
      [rover, away, mine],
      (id) => touched.push(id),
      (r) => sent.push(r.id),
    );
  tick();
  expect([pad.recharge, touched, mine.fuelMJ]).toEqual([1, [5], 0]); // it asks its network for power first
  pad.progress = 2; // two seconds at full power
  tick();
  expect([mine.fuelMJ, away.fuelMJ, rover.fuelMJ, pad.progress]).toEqual([
    (2 * MACHINES.hover_pad.drawKW) / 1000,
    0,
    0,
    0,
  ]);
  expect(sent).toEqual([1]);
  mine.fuelMJ = HOVER.TANK - 1;
  pad.progress = 2;
  tick();
  expect(mine.fuelMJ).toBe(HOVER.TANK);
  tick();
  expect(pad.recharge).toBe(0); // full: the station rests
  mine.fuelMJ = 10;
  mine.speed = 5; // passing over it does not count
  tick();
  expect(pad.recharge).toBe(0);
});

test("co-op and SQLite: deploy from the kit, one pilot, shared trunk, no fuel, pickup, and it comes back after a restart", () => {
  const db = new RoomStore(":memory:");
  const name = "hover-24";
  db.save(name, {
    ...{ v: 24, deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } },
    players: { [testKey("Ana")]: { hover: 1, rover: 1, coal: 5, logs: 500 }, [testKey("Eli")]: {} },
  });
  const room = createRoom(name, db);
  const [a, b] = [room.join("Ana"), room.join("Eli")];
  const w = new WorldGen(room.room.seed);
  for (const p of [a, b]) room.moveTo(p, w, 0, 2.6);
  room.send(a, { t: "rover_place", x: 0, z: 0, yaw: 0, kind: "hover" });
  expect([a.last("rover_result")?.ok, a.inventory().hover, a.inventory().rover]).toEqual([true, 0, 1]);
  const state = () => b.last("rovers")!.list[0]!;
  expect(state()).toMatchObject({ kind: "hover", fuelMJ: 0, driver: null });
  expect(state().y - Math.max(w.height(0, 0), WORLD.SEA_LEVEL)).toBeGreaterThanOrEqual(HOVER.MIN_ALT - 0.01);
  room.send(a, { t: "rover_board", id: 1 });
  room.send(b, { t: "rover_board", id: 1 });
  expect([b.last("rover_result")?.ok, state().driver]).toEqual([false, a.last("welcome")!.id]);
  room.send(a, { ...state(), t: "rover_drive", alt: HOVER.MIN_ALT, speed: 0.4, z: -0.02 });
  expect(a.last("rover_result")).toMatchObject({ ok: false, reason: NO_CHARGE() }); // it leaves the factory empty
  room.send(a, { t: "rover_exit" });
  expect(a.last("rover_result")?.exit).toBeDefined();
  room.send(a, { t: "rover_op", id: 1, op: "fuel", item: "coal", count: 5 });
  expect(a.last("rover_result")).toMatchObject({ ok: false, reason: "Se recarga sobre una estación" });
  room.send(a, { t: "rover_op", id: 1, op: "store", item: "logs", count: 500 });
  expect(state().trunk.logs).toBe(HOVER.TRUNK);
  room.room.save();
  room.room.dispose();
  const next = createRoom(name, db);
  const c = next.join("Eli");
  expect(c.last("welcome")?.rovers?.[0]).toMatchObject({ kind: "hover", trunk: { logs: HOVER.TRUNK }, driver: null });
  next.moveTo(c, w, 0, 2.6);
  next.send(c, { t: "rover_pickup", id: 1 });
  expect(c.inventory()).toMatchObject({ hover: 1, logs: HOVER.TRUNK });
  next.room.dispose();
  db.close();
});
