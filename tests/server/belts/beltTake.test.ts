import { expect, test } from "bun:test";
import { INVENTORY_CAP } from "../../../src/server/state/Inventories";
import type { BeltState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

/** A belt between two storages (nothing to send, so it only carries what is put on it) and the player beside it. */
function loaded(inventory: Record<string, number> = {}) {
  const rig = buildRig({ belt: 20, ...inventory });
  const a = rig.build.machines.add("storage", 0, 0, 0, 0, null);
  const b = rig.build.machines.add("storage", 14, 0, 0, 0, null);
  rig.build.handle(rig.p, { t: "belt", a: a.id, aPort: 1, b: b.id, bPort: 0 });
  const belt = [...rig.build.belts.all.values()][0] as BeltState;
  belt.items = [
    { id: 11, item: "heavy_frame", d: 7 },
    { id: 12, item: "coal", d: 3 },
    { id: 13, item: "propulsion_core", d: 1 },
  ];
  rig.p.state.x = 5.5; // beside the belt (it starts at the storage's mouth, x 2.39), nearest the coal
  const take = (itemId?: number) => rig.build.handle(rig.p, { t: "belt_take", id: belt.id, itemId });
  const carried = () => ["heavy_frame", "coal", "propulsion_core"].map((k) => rig.p.inventory[k as "coal"] ?? 0);
  return { ...rig, belt, take, carried };
}

const total = (belt: BeltState, carried: number[]) => belt.items.length + carried.reduce((n, k) => n + k, 0);

test("E on a belt picks the item asked for off it into the inventory, and tells everyone", () => {
  const { belt, take, carried, sent } = loaded();
  take(11);
  expect(belt.items.map((it) => it.id)).toEqual([12, 13]);
  expect(carried()).toEqual([1, 0, 0]);
  const update = sent.filter((m) => m.t === "belts").at(-1);
  expect(update?.t === "belts" && update.list[0]?.items.map((it) => it.id)).toEqual([12, 13]);
  take(13);
  expect(carried()).toEqual([1, 0, 1]);
});

test("without an item asked for (or one gone already), it takes the one nearest the player", () => {
  const { belt, take, carried } = loaded();
  take();
  expect([belt.items.map((it) => it.id), carried()]).toEqual([
    [11, 13],
    [0, 1, 0],
  ]);
  take(12); // taken already: the nearest one left instead
  expect(belt.items.map((it) => it.id).length).toBe(1);
});

test("a full inventory, or a belt out of reach, leaves the item riding: nothing is duplicated or lost", () => {
  const { belt, take, carried, sent, p } = loaded({ heavy_frame: INVENTORY_CAP });
  const before = total(belt, carried());
  take(11);
  expect(belt.items.length).toBe(3);
  expect(sent.filter((m) => m.t === "belted").at(-1)).toMatchObject({
    ok: false,
    reason: "Inventario lleno: no cabe Bastidor pesado",
  });
  p.state.x = 60;
  take(12);
  expect(sent.filter((m) => m.t === "belted").at(-1)).toMatchObject({ ok: false, reason: "Acércate más a la cinta" });
  p.state.x = 5.5;
  for (let i = 0; i < 6; i++) take(); // more takes than items: the extra ones find the belt empty
  expect(belt.items.map((it) => it.id)).toEqual([11]);
  expect(total(belt, carried())).toBe(before);
});
