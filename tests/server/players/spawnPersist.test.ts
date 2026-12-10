import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { encodeClientState, PlayerFlags } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom, type FakeSocket, testKey } from "../../support/roomHarness";

const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };

/** Stand a player at (x, y, z) facing `yaw`, as their client would report it. */
function stand(room: ReturnType<typeof createRoom>, s: FakeSocket, x: number, y: number, z: number, yaw: number) {
  const state = { x, y, z, yaw, pitch: 0, flags: PlayerFlags.Grounded };
  room.room.onBinary(s, new Uint8Array(encodeClientState(state)));
}

const near = (got: { x: number; y: number; z: number; yaw: number } | undefined, want: typeof got) => {
  expect(got).toBeDefined();
  for (const k of ["x", "y", "z", "yaw"] as const) expect(got![k]).toBeCloseTo(want![k], 3); // float32 on the wire
};

test("a player comes back where they left, through a save in SQLite (v19); a new name starts by the origin", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(19); // by operator key from v20
  expect(LOADABLE_VERSIONS.slice(0, 19)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
  const store = new RoomStore(":memory:");
  const first = createRoom("lejos", store);
  const world = new WorldGen(first.room.seed);
  const ana = first.join("Ana");
  expect(ana.last("welcome")?.spawn).toBeUndefined();
  // On a second floor: well above the ground under them.
  const spot = { x: 812.5, y: world.height(812.5, -340) + 6, z: -340, yaw: 2.25 };
  stand(first, ana, spot.x, spot.y, spot.z, spot.yaw);
  first.leave(ana);
  first.room.save();
  first.room.dispose();
  near(store.load("lejos")?.spawns?.[testKey("Ana")], spot);

  const second = createRoom("lejos", store);
  near(second.join("Ana").last("welcome")?.spawn, spot);
  expect(second.join("Beto").last("welcome")?.spawn).toBeUndefined();
  // Online and not moved yet: the server already has them there, so a save keeps the spot.
  second.room.save();
  near(store.load("lejos")?.spawns?.[testKey("Ana")], spot);
  second.room.dispose();
  store.close();
});

test("saves from v1 to v18 have no spawns and still load; broken entries are ignored", () => {
  const store = new RoomStore(":memory:");
  for (const v of [1, 9, 18]) {
    store.save(`v${v}`, { v, ...blank, players: { Ana: { logs: 2 } } });
    const old = createRoom(`v${v}`, store);
    const w = old.join("Ana").last("welcome");
    expect([w?.spawn, w?.inventory]).toEqual([undefined, { logs: 2 }]);
    old.room.dispose();
  }
  const spawns = {
    Ana: { x: 10, y: 4, z: -3, yaw: 1 },
    Beto: { x: "10", y: 4, z: -3, yaw: 1 },
    Cleo: { x: null, y: 4, z: -3, yaw: 1 },
    Dani: "here",
  };
  store.save("rota", { v: SAVE_VERSION, ...blank, players: {}, spawns } as never);
  const room = createRoom("rota", store);
  expect(room.join("Ana").last("welcome")?.spawn).toEqual({ x: 10, y: 4, z: -3, yaw: 1 });
  for (const name of ["Beto", "Cleo", "Dani"]) expect(room.join(name).last("welcome")?.spawn).toBeUndefined();
  room.room.dispose();
  store.close();
});
