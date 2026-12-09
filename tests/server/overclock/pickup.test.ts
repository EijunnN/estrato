import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { CORES } from "../../../src/shared/overclock/coreSites";
import { roomSeed } from "../../../src/shared/util/math";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom } from "../../support/roomHarness";

const reasons = (s: { all(t: "built"): Array<{ ok: boolean; reason?: string }> }) =>
  s.all("built").flatMap((m) => (m.ok ? [] : [m.reason]));

test("every world has guaranteed cores 160–400 m out and more on extreme spots, never near the spawn", () => {
  for (const seed of [1, 5, 42, 777, 123456]) {
    const world = new WorldGen(seed);
    const ring = world.cores.ring.map((c) => Math.hypot(c.x, c.z));
    expect(ring.length).toBe(CORES.RING_COUNT);
    expect(ring.every((r) => r >= CORES.RING_MIN && r <= CORES.RING_MAX)).toBe(true);
    const near = world.cores.near(0, 0, 900);
    expect(near.length).toBeGreaterThan(CORES.RING_COUNT);
    expect(near.every((c) => Math.hypot(c.x, c.z) > CORES.MIN_RADIUS)).toBe(true);
    expect(near.every((c) => world.cores.site(c.id)?.x === c.x && c.y > world.height(c.x, c.z))).toBe(true);
    expect(new WorldGen(seed).cores.near(0, 0, 900)).toEqual(near); // deterministic
  }
});

test("a core is picked up once, only from close by, and the ledger keeps it gone after a save", () => {
  const store = new RoomStore(":memory:");
  const world = new WorldGen(roomSeed("nucleos"));
  const core = world.cores.ring[0]!;
  const { room, join, moveTo, send } = createRoom("nucleos", store);
  const a = join("A");
  const b = join("B");
  send(a, { t: "core_pickup", id: core.id });
  expect(reasons(a)).toEqual(["Demasiado lejos del núcleo"]);
  moveTo(a, world, core.x + 1, core.z);
  moveTo(b, world, core.x - 1, core.z);
  send(a, { t: "core_pickup", id: core.id });
  send(b, { t: "core_pickup", id: core.id });
  expect(a.inventory().overclock_core).toBe(1);
  expect(b.last("cores")).toEqual({ t: "cores", taken: [core.id], by: a.last("welcome")!.id });
  expect(reasons(b)).toEqual(["Ese núcleo ya no está"]);
  expect(b.inventory().overclock_core).toBeUndefined();
  room.save();
  expect(store.load("nucleos")?.cores).toEqual([core.id]);
  room.dispose();
  const back = createRoom("nucleos", store);
  const c = back.join("C");
  expect(c.last("welcome")?.cores).toEqual([core.id]);
  back.moveTo(c, world, core.x, core.z);
  back.send(c, { t: "core_pickup", id: core.id });
  expect(reasons(c)).toEqual(["Ese núcleo ya no está"]);
  back.room.dispose();
  store.close();
});

test("a full inventory leaves the core where it is", () => {
  const store = new RoomStore(":memory:");
  const world = new WorldGen(roomSeed("lleno"));
  const core = world.cores.ring[1]!;
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], machines: [], cables: [] };
  store.save("lleno", { ...save, players: { A: { overclock_core: 999 } }, next: { machine: 1, cable: 1 } });
  const { room, join, moveTo, send } = createRoom("lleno", store);
  const a = join("A");
  moveTo(a, world, core.x, core.z);
  send(a, { t: "core_pickup", id: core.id });
  expect(reasons(a)).toEqual(["Inventario lleno"]);
  expect(a.all("cores")).toEqual([]);
  room.save();
  expect(store.load("lleno")?.cores).toEqual([]);
  room.dispose();
  store.close();
});
