import { expect, test } from "bun:test";
import { once } from "../../../src/client/startup/assets";
import { needsFull, RoomGate } from "../../../src/client/startup/room";
import { MACHINES } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";

test("menu preload and early play share work and can retry a failed request", async () => {
  let count = 0;
  const start = once(async () => {
    if (++count === 1) throw Error("offline");
    return count;
  });
  const first = start();
  expect(start()).toBe(first);
  await expect(first).rejects.toThrow("offline");
  expect(await start()).toBe(2);
  expect(await start()).toBe(2);
});
test("only starter technology and empty kits can enter without the full library", () => {
  expect(needsFull({ t: "tech", tech: freshTech() })).toBe(false);
  expect(needsFull({ t: "tech", tech: freshTech(true) })).toBe(true);
  for (const n of [0, 1]) expect(needsFull({ t: "inv", inventory: { [MACHINES.hydro.item]: n } })).toBe(!!n);
});
test("room events received during loading are released once, in order", () => {
  const gate = new RoomGate(() => {
    throw Error("unexpected load");
  });
  const got: number[] = [];
  const msg = { t: "tech" as const, tech: freshTech() };
  gate.accept(msg, () => got.push(1));
  gate.accept(msg, () => got.push(2));
  expect(got).toEqual([]);
  gate.open();
  gate.open();
  gate.accept(msg, () => got.push(3));
  expect(got).toEqual([1, 2, 3]);
});
