import { expect, test } from "bun:test";
import { Favorites } from "../../src/client/control/Favorites";
import { calculate, search } from "../../src/client/control/search";
import { Tasks } from "../../src/client/control/Tasks";
import { hiddenBush, indexSites } from "../../src/client/world/terrain/siteMask";
import { RECIPE_BY_ID } from "../../src/shared/data/recipes";
import { entries } from "../../src/shared/vehicles/rover";

test("three persisted bars reserve a slot at zero without duplicating a returning item", () => {
  const bars = new Favorites("null");
  bars.toggle(6, "smelter");
  expect(bars.assign(["smelter"], { coal: 1 })[6]).toBe("smelter");
  bars.cycle(-1);
  expect(bars.page).toBe(2);
  expect(bars.pins[6]).toBeNull();
  bars.toggle(0, "belt");
  const back = new Favorites(bars.serialize());
  expect(back.pins[0]).toBe("belt");
  back.cycle(1);
  const slots = back.assign(["smelter"], { smelter: 4, coal: 1 });
  expect(slots[6]).toBe("smelter");
  expect(slots.filter((x) => x === "smelter")).toHaveLength(1);
  back.toggle(6, "smelter");
  expect(back.assign(slots, { coal: 1 })[6]).toBeNull();
});
test("calculator respects precedence, invalid expressions never execute", () => {
  expect(calculate("120/8")).toBe(15);
  expect(calculate("(60+40)*2")).toBe(200);
  expect(calculate("-1,5 + 4*2")).toBe(6.5);
  for (const bad of ["", "1 2", "2/0", "2+", "()", "(5", "1;alert(1)", "Math.abs(1)"])
    expect(calculate(bad)).toBeNull();
});
test("universal search folds accents and indexes structures, machines and technology", () => {
  expect(search("polimero")[0]).toMatchObject({ item: "polymer" });
  expect(search("fundidora")[0]).toMatchObject({ item: "smelter" });
  expect(search("pasacintas").some((a) => "item" in a && a.item === "belt_wall")).toBe(true);
  expect(search("logistica").some((a) => "tech" in a)).toBe(true);
});
test("tasks combine recipes and module costs, drop deleted plans", () => {
  const tasks = new Tasks();
  tasks.change("r:smelter", 3);
  tasks.change("r:smelter", -1);
  tasks.change("b:factory", 2);
  const { total } = tasks.totals([
    {
      name: "nave",
      id: "factory",
      author: "a",
      structures: [{ type: "wall", dx: 0, dy: 0, dz: 0, rot: 0 }],
      machines: [],
      belts: [],
      pipes: [],
      cables: [],
    },
  ]);
  for (const [id, q] of entries(RECIPE_BY_ID.get("smelter")!.inputs)) expect(total[id]).toBe(q * 2);
  expect(total.wall).toBe(2);
  expect(tasks.totals([]).names).toHaveLength(1);
  tasks.change("r:smelter", -2);
  expect(tasks.counts.size).toBe(0);
});
test("trunkless bushes disappear even outside the shader shortlist and return on removal", () => {
  const wall = { type: "wall" as const, id: 1, x: 500, z: 0, rot: 0, y: 1 };
  indexSites([{ type: "smelter", x: 0, z: 0 }], [wall, { ...wall, id: 2, type: "foundation", z: 16 }]);
  expect(hiddenBush(2, 0, 0)).toBe(true);
  expect(hiddenBush(2, 503, 0)).toBe(true);
  expect(hiddenBush(2, 500, 16)).toBe(true);
  expect(hiddenBush(0, 0, 0)).toBe(false);
  indexSites([], []);
  expect(hiddenBush(2, 503, 0)).toBe(false);
});
