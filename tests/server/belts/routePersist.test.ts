import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import type { BeltState, PipeState } from "../../../src/shared/net/protocol";
import { createRoom } from "../../support/roomHarness";

/** A room with a manufacturer fed by a belt, and a pipe; `style`: how both run (left out: as a save before v14). */
function save(v: number, style?: "straight") {
  const sim = new MachineSim();
  const st = sim.add("storage", 0, 0, 0, 30, null);
  const mf = sim.add("manufacturer", 20, 0, 0, 30, null);
  const pump = sim.add("pump", 0, 30, 0, 30, null);
  const tank = sim.add("fluid_tank", 6, 44, 0, 30, null);
  Object.assign(mf, { recipe: "heavy_frame", input: { steel_beam: 9 }, output: { heavy_frame: 2 } });
  const s = style ? { style } : {};
  const belts: BeltState[] = [
    { id: 1, from: st.id, fromPort: 1, to: mf.id, toPort: 0, length: 14, cost: 7, items: [], ...s },
  ];
  const pipes: PipeState[] = [{ id: 1, a: pump.id, b: tank.id, length: 16, cost: 8, flow: 0, fluid: null, ...s }];
  const m = sim.save();
  const base = { v, deposits: [], branches: [], felled: [], players: {}, ...m, belts, pipes };
  return { save: { ...base, next: { ...m.next, belt: 2, pipe: 2 } }, mf };
}

test("90° belts and pipes and the manufacturer survive SQLite (v14 on)", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(14);
  const store = new RoomStore(":memory:");
  const { save: s, mf } = save(SAVE_VERSION, "straight");
  store.save("fabrica", s);
  const back = createRoom("fabrica", store);
  const w = back.join("A").last("welcome")!;
  expect([w.belts[0]?.style, w.pipes[0]?.style]).toEqual(["straight", "straight"]);
  expect(w.machines.find((x) => x.id === mf.id)).toMatchObject({ type: "manufacturer", recipe: "heavy_frame" });
  back.room.save();
  const again = store.load("fabrica");
  expect([again?.v, again?.belts?.[0]?.style, again?.pipes?.[0]?.style]).toEqual([
    SAVE_VERSION,
    "straight",
    "straight",
  ]);
  back.room.dispose();
  store.close();
});

test("saves from v1 to v13 still load: their belts and pipes are curves", () => {
  expect(LOADABLE_VERSIONS.slice(0, 14)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  const store = new RoomStore(":memory:");
  store.save("antigua", save(13).save);
  const back = createRoom("antigua", store);
  const w = back.join("A").last("welcome")!;
  expect([w.belts.length, w.belts[0]?.style, w.pipes[0]?.style]).toEqual([1, undefined, undefined]);
  back.room.dispose();
  store.close();
});
