import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { ITEMS } from "../../../src/shared/data/items";
import { createRoom } from "../../support/roomHarness";

const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };

test("the zipline goes in the hands, independent of the face and the back", () => {
  expect(ITEMS.zipline.slot).toBe("hands");
  const store = new RoomStore(":memory:");
  const kit = { zipline: 2, jetpack: 1, respirator: 1 };
  store.save("taller", { v: SAVE_VERSION, ...blank, players: { Ana: kit } });
  const { room, join, send } = createRoom("taller", store);
  const ana = join("Ana");
  expect(ana.last("welcome")?.gear).toEqual({ face: null, back: null, hands: null });
  for (const item of ["zipline", "jetpack", "respirator"] as const) send(ana, { t: "equip", item });
  expect([ana.last("gear")?.gear, ana.inventory()]).toEqual([
    { face: "respirator", back: "jetpack", hands: "zipline" },
    { zipline: 1 },
  ]);
  send(ana, { t: "equip", item: "zipline" }); // the same one again: nothing changes
  expect(ana.inventory()).toEqual({ zipline: 1 });
  send(ana, { t: "unequip", slot: "hands" });
  expect([ana.last("gear")?.gear, ana.inventory()]).toEqual([
    { face: "respirator", back: "jetpack", hands: null },
    { zipline: 2 },
  ]);
  send(ana, { t: "unequip", slot: "back" });
  send(ana, { t: "equip", item: "zipline" });
  expect(ana.last("gear")?.gear).toEqual({ face: "respirator", back: null, hands: "zipline" });
  room.dispose();
  store.close();
});
