import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, type RoomSave, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { RECIPE_BY_ID } from "../../../src/shared/data/recipes";
import { STRUCTURE_FOR_ITEM } from "../../../src/shared/data/structures";
import { freshTech, recipeUnlocked } from "../../../src/shared/data/tech";
import { createRoom, testKey } from "../../support/roomHarness";

const blank = {
  deposits: [],
  branches: [],
  felled: [],
  machines: [],
  cables: [],
  next: { machine: 1, cable: 1, structure: 20 },
};
const recipes = [
  ["belt_wall", 3, 1, 0, 2],
  ["pipe_wall", 3, 0, 1, 2],
  ["roof", 3, 1, 0, 2],
  ["skylight_roof", 2, 2, 0, 2.5],
  ["stairs", 4, 1, 0, 2],
  ["pillar", 2, 1, 0, 1.5],
] as const;

test("SQLite reads each version 1..20 and carries the legacy player, research and builds forward", () => {
  expect(SAVE_VERSION).toBe(26);
  expect(LOADABLE_VERSIONS).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
  const db = new RoomStore(":memory:");
  for (let v = 1; v <= 20; v++) {
    const key = v === 20 ? testKey("Ana") : "Ana";
    const save: RoomSave = { ...blank, v, players: { [key]: { logs: v } } };
    if (v === 20) save.operators = { [key]: "Ana" };
    if (v >= 6) save.tech = { ...freshTech(), unlocked: ["logistics", "architecture"] };
    if (v >= 7) save.structures = [[1, "foundation", 0, 2, 0, 0]];
    const name = `hall${v}`;
    db.save(name, save);
    const r = createRoom(name, db, {});
    const welcome = r.join("Ana").last("welcome")!;
    expect(welcome.inventory.logs).toBe(v);
    expect(welcome.structures.length).toBe(v >= 7 ? 1 : 0);
    if (v >= 6)
      for (const [id, ferrite, steel, copper, seconds] of recipes) {
        const recipe = RECIPE_BY_ID.get(id)!;
        expect(STRUCTURE_FOR_ITEM[id]).toBe(id);
        expect(recipe).toMatchObject({ tech: "architecture", category: "building", output: id, count: 1, seconds });
        expect([recipe.inputs.ferrite_ingot, recipe.inputs.steel_beam ?? 0, recipe.inputs.copper_ingot ?? 0]).toEqual([
          ferrite,
          steel,
          copper,
        ]);
        expect(recipeUnlocked(recipe, welcome.tech)).toBe(true);
        expect(recipeUnlocked(recipe, freshTech())).toBe(false);
      }
    r.room.save();
    expect(db.load(name)?.v).toBe(SAVE_VERSION);
    r.room.dispose();
  }
  db.close();
});
test("a v21 SQLite round trip keeps every module, quarter turn, id and remaining stock", () => {
  const db = new RoomStore(":memory:");
  const structures: RoomSave["structures"] = recipes.map(([type], i) => [i + 1, type, i * 8, 2 + i * 4, 0, i % 4]);
  const inventory = Object.fromEntries(recipes.map(([type]) => [type, 2]));
  db.save("hall", {
    ...blank,
    v: 21,
    structures,
    players: { [testKey("Ana")]: inventory },
    operators: { [testKey("Ana")]: "Ana" },
  });
  const r = createRoom("hall", db, {});
  const welcome = r.join("Ana").last("welcome")!;
  expect(welcome.inventory).toEqual(inventory);
  expect(welcome.structures.map((s) => [s.id, s.type, s.x, s.y, s.z, (s.rot * 2) / Math.PI])).toEqual(structures);
  r.room.save();
  expect(db.load("hall")?.structures).toEqual(structures);
  expect(db.load("hall")?.next.structure).toBe(20);
  r.room.dispose();
  db.close();
});
