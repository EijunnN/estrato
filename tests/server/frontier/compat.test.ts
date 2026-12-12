import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { freshTech } from "../../../src/shared/data/tech";
import { defaultLogic } from "../../../src/shared/logic/logic";
import { createRoom, testKey } from "../../support/roomHarness";

const at = (id: number, type: string, x: number, more: object = {}) => ({
  id,
  type,
  x,
  z: 60,
  rot: 0,
  hue: 20,
  node: null,
  ...more,
});
/** A small factory as any old version saved it: bare machines, a cable, a player's backpack. */
const old = (v: number) => ({
  v,
  deposits: [],
  branches: [],
  felled: [],
  machines: [
    at(1, "generator", 0, { fuel: { logs: 12 } }),
    at(2, "pole", 8),
    at(3, "smelter", 16, { recipe: "ferrite_ingot", input: { ferrite_ore: 5 } }),
    at(4, "storage", 24, { items: { steel_beam: 30 } }),
    at(5, "reactor", 60, { fuel: { fuel_rod: 2 }, burn: 800, water: 40 }),
    at(6, "assembler", 90, { recipe: "circuit" }),
  ],
  cables: [{ id: 1, a: 1, b: 2, cost: 2 }, { id: 2, a: 2, b: 3, cost: 2 }], // biome-ignore format: rows
  players: { [v >= 20 ? testKey("Ana") : "Ana"]: { logs: v, belt2: 3 } },
  tech: freshTech(),
  next: { machine: 7, cable: 3 },
});

test("every save from v1 to v23 loads clean into v24: the factory as it was, the frontier untouched", () => {
  expect(SAVE_VERSION).toBe(24);
  expect(LOADABLE_VERSIONS).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  const db = new RoomStore(":memory:");
  for (let v = 1; v <= 23; v++) {
    const name = `viejo-${v}`;
    db.save(name, old(v) as never);
    const r = createRoom(name, db, { sandbox: false });
    const w = r.join("Ana").last("welcome");
    expect([w?.capsules, w?.alts, w?.robots]).toEqual([[], [], []]);
    expect(w?.inventory).toEqual({ logs: v, belt2: 3 });
    expect(w?.machines.map((m) => m.type)).toEqual(["generator", "pole", "smelter", "storage", "reactor", "assembler"]);
    expect(w?.cables.length).toBe(2);
    const reactor = w?.machines.find((m) => m.type === "reactor");
    expect([reactor?.output, reactor?.burn, reactor?.fuel, reactor?.logic, reactor?.open]).toEqual([
      {},
      800,
      { fuel_rod: 2 },
      undefined,
      undefined,
    ]);
    expect(w?.machines.find((m) => m.type === "smelter")).toMatchObject({
      recipe: "ferrite_ingot",
      input: { ferrite_ore: 5 },
    });
    r.room.save();
    r.room.dispose();
    const saved = db.load(name);
    expect(saved).toMatchObject({ v: 24, capsules: [], alts: [], robots: { jobs: [], requests: {}, transit: [] } });
    expect(saved?.machines.length).toBe(6);
    const again = createRoom(name, db, { sandbox: false }); // and what v24 wrote loads again
    expect(again.join("Ana").last("welcome")?.machines.length).toBe(6);
    again.room.dispose();
  }
  db.close();
});

test("v24 keeps the new machine fields and cleans what a save should not hold", () => {
  const db = new RoomStore(":memory:");
  const base = old(24);
  const logic = { ...defaultLogic("logic_sensor"), ch: 5, cmp: ">", value: 70 };
  const machines = [
    ...base.machines.slice(0, 4),
    at(5, "reactor", 60, { fuel: { plutonium_rod: 1 }, output: { nuclear_waste: 17 } }),
    at(6, "logic_sensor", 90, { logic }),
    at(7, "power_switch", 100, { open: true, logic: { ...defaultLogic("power_switch"), ch: 99 } }),
    at(8, "sign_panel", 110, { text: "Sector  B\n<ok>", logic: "garbage" }),
    at(9, "roboport", 130, { input: { constructor_bot: 5 }, items: { belt2: 12 } }),
    at(10, "pole", 140, { logic, text: "x" }),
  ];
  const robots = { jobs: [{ view: { id: 3, tower: 999 } }, "junk"], requests: { [testKey("Ana")]: [["belt2", 100], ["nope", 1]] }, transit: [[9, { belt2: 8, nope: 2 }], [4, { coal: 1 }]], next: 4 }; // biome-ignore format: one row
  const extra = { machines, next: { machine: 11, cable: 3 }, alts: ["steel_refined", "made_up"], capsules: [{ id: 1, given: { logs: 5 }, charge: 999, open: true, offer: ["circuit_titanium", "x"], pick: "steel_refined" }, { id: 777, open: true }] }; // biome-ignore format: one row
  db.save("nuevo", { ...base, ...extra, robots } as never);
  const r = createRoom("nuevo", db, { sandbox: false });
  const w = r.join("Ana").last("welcome");
  const m = (id: number) => w?.machines.find((x) => x.id === id);
  expect([m(5)?.output, m(5)?.fuel]).toEqual([{ nuclear_waste: 17 }, { plutonium_rod: 1 }]);
  expect([m(6)?.logic, m(7)?.open, m(7)?.logic?.ch]).toEqual([logic as never, true, 8]);
  expect([m(8)?.text, m(8)?.logic, m(10)?.logic]).toEqual(["Sector  B<ok>", defaultLogic("sign_panel"), undefined]);
  expect([m(9)?.input, m(9)?.items]).toEqual([{ constructor_bot: 5 }, { belt2: 20 }]); // the cargo in the air landed
  expect([w?.alts, w?.robots]).toEqual([["steel_refined"], []]);
  expect(w?.capsules).toEqual([
    { id: 1, given: {}, open: true, offer: ["circuit_titanium"], pick: "steel_refined", charge: expect.any(Number) },
  ]);
  expect(w?.capsules?.[0]?.charge).toBeLessThanOrEqual(10);
  r.room.save();
  r.room.dispose();
  expect(db.load("nuevo")?.robots).toMatchObject({
    jobs: [],
    requests: { [testKey("Ana")]: [["belt2", 100]] },
    transit: [],
  });
  db.close();
});
