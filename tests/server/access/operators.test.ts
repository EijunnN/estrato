import { expect, test } from "bun:test";
import { sha256Hex } from "../../../src/server/access/OperatorRegistry";
import { REFUSED, REPLACED } from "../../../src/server/access/RoomGate";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { createRoom } from "../../support/roomHarness";

const TOKEN_A = "a".repeat(64);
const TOKEN_B = "b".repeat(64);
const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };

/** A room where Eijun (token A) has joined. */
function eijunPlays(store: RoomStore) {
  const r = createRoom("colonia", store, {});
  const a = r.join("Eijun", 10, { token: TOKEN_A });
  return { ...r, a };
}

test("someone else cannot join under an operator's name, online or offline, in any case", () => {
  const store = new RoomStore(":memory:");
  store.save("colonia", { v: 19, ...blank, players: { Eijun: { logs: 40, respirator: 1 } } });
  const { room, join, leave, a } = eijunPlays(store);
  expect(a.last("welcome")?.inventory).toEqual({ logs: 40, respirator: 1 }); // claimed from the v19 save
  for (const name of ["Eijun", "eijun", " EIJUN "]) {
    const b = join(name, 10, { token: TOKEN_B });
    expect(b.all("welcome")).toEqual([]);
    expect([b.last("error")?.message, b.closed]).toEqual([REFUSED.name.message, REFUSED.name.code]);
  }
  leave(a);
  const late = join("Eijun", 10, { token: TOKEN_B });
  expect(late.all("welcome")).toEqual([]);
  expect(join("Eijun", 10, { token: undefined }).all("welcome")).toEqual([]); // no token at all: turned away too
  room.save();
  const saved = store.load("colonia");
  expect(saved?.operators).toEqual({ [sha256Hex(TOKEN_A)]: "Eijun" });
  expect(saved?.players).toEqual({ [sha256Hex(TOKEN_A)]: { logs: 40, respirator: 1 } }); // name entry migrated
  expect(JSON.stringify(saved)).not.toContain(TOKEN_A);
  room.dispose();
  store.close();
});

test("an operator may change name and keeps what they carry, wear and where they stood", () => {
  const store = new RoomStore(":memory:");
  store.save("colonia", { v: 19, ...blank, players: { Eijun: { respirator: 1, coal: 3 } } });
  const { room, join, leave, send, a } = eijunPlays(store);
  send(a, { t: "equip", item: "respirator" });
  leave(a);
  const renamed = join("Eijun2", 10, { token: TOKEN_A }).last("welcome");
  expect([renamed?.inventory, renamed?.gear.face, renamed?.spawn]).toEqual([
    { coal: 3 },
    "respirator",
    expect.anything(),
  ]);
  const b = join("Eijun", 10, { token: TOKEN_B }); // the old name is free again
  expect(b.last("welcome")?.inventory).toEqual({});
  room.dispose();
  store.close();
});

test("the same operator reconnecting replaces their old socket instead of being locked out", () => {
  const { room, join } = createRoom("colonia", null, {});
  const first = join("Eijun", 10, { token: TOKEN_A });
  const other = join("Beto");
  const second = join("Eijun", 10, { token: TOKEN_A });
  expect(first.closed).toBe(REPLACED);
  expect(second.last("welcome")?.players.map((p) => p.name)).toEqual(["Beto"]);
  expect(other.all("leave").length).toBe(1);
  room.dispose();
});

test("saves are v21 and every version from v1 still loads (legacy names claimed on first join)", () => {
  expect(SAVE_VERSION).toBe(21);
  expect(LOADABLE_VERSIONS).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
  const store = new RoomStore(":memory:");
  for (const v of [1, 5, 19]) {
    store.save(`v${v}`, { v, ...blank, players: { Ana: { logs: v } } });
    const r = createRoom(`v${v}`, store, {});
    expect(r.join("Ana", 10, { token: TOKEN_A }).last("welcome")?.inventory).toEqual({ logs: v });
    expect(r.join("Beto", 10, { private: true, pass: "x" }).last("welcome")?.access).toEqual({
      private: false,
      locked: false,
    });
    r.room.save();
    expect(store.load(`v${v}`)?.v).toBe(21);
    r.room.dispose();
  }
  store.close();
});
