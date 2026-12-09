import { expect, test } from "bun:test";
import { BeltSim } from "../../../src/server/belts/BeltSim";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { createRoom } from "../../support/roomHarness";

/** A storage, a smart splitter with rules, a reversed lift and a Mk2 belt between the first two, as saved. */
function factory() {
  const sim = new MachineSim();
  const st = sim.add("storage", -10, 0, 0, 30, null);
  const sp = sim.add("smart_splitter", 0, 0, 0, 30, null);
  sp.filters = ["coal", "overflow", "none"];
  const lift = sim.add("lift", 10, 0, 0, 30, null);
  lift.reversed = true;
  const belts = new BeltSim(sim);
  const b = belts.add({ from: st.id, fromPort: 1, to: sp.id, toPort: 0 }, 7.5, 4, 2);
  belts.all.get(b.id)?.items.push({ id: 1, item: "coal", d: 3 });
  return { m: sim.save(), b: belts.save() };
}

test("Mk2 belts, smart splitter rules and reversed lifts survive a save in SQLite (v8)", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(8);
  const store = new RoomStore(":memory:");
  const { m, b } = factory();
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m, belts: b.belts };
  store.save("fabrica", JSON.parse(JSON.stringify({ ...save, next: { ...m.next, belt: b.next } })));
  const back = createRoom("fabrica", store);
  const welcome = back.join("A").last("welcome")!;
  const [st, sp, lift] = welcome.machines;
  expect([st?.filters, sp?.filters, lift?.reversed, st?.reversed]).toEqual([
    undefined,
    ["coal", "overflow", "none"],
    true,
    undefined,
  ]);
  expect(welcome.belts.map((x) => [x.tier, x.cost, x.items.map((it) => it.item)])).toEqual([[2, 4, ["coal"]]]);
  back.room.save();
  const saved = store.load("fabrica");
  expect([saved?.v, saved?.belts?.[0]?.tier, saved?.machines[1]?.filters, saved?.machines[2]?.reversed]).toEqual([
    SAVE_VERSION,
    2,
    ["coal", "overflow", "none"],
    true,
  ]);
  back.room.dispose();
});

test("saves from v1 to v7 still load: plain belts, splitters open to anything, lifts going up", () => {
  expect(LOADABLE_VERSIONS).toContain(8);
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const a = sim.add("storage", -10, 0, 0, 30, null);
  const c = sim.add("storage", 10, 0, 0, 30, null);
  const m = sim.save();
  const belts = [{ id: 1, from: a.id, fromPort: 1, to: c.id, toPort: 0, length: 15, cost: 8, items: [] }];
  for (const v of [1, 3, 7]) {
    const old = { v, deposits: [], branches: [], felled: [], players: {}, ...m, ...(v >= 3 ? { belts } : {}) };
    store.save(`vieja${v}`, JSON.parse(JSON.stringify(old)));
    const back = createRoom(`vieja${v}`, store);
    const welcome = back.join("A").last("welcome")!;
    expect(welcome.belts.map((x) => x.tier ?? 1)).toEqual(v >= 3 ? [1] : []);
    expect(welcome.machines.map((x) => [x.filters, x.reversed])).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ]);
    back.room.dispose();
  }
});
