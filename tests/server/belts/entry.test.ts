import { expect, test } from "bun:test";
import { BELT, flowSpeed } from "../../../src/shared/rules/belts";
import { buildRig } from "../../support/buildRig";

const dt = 1 / 20;
for (const tier of [1, 2, 3] as const) {
  for (const type of ["storage", "extractor", "support", "splitter", "merger", "lift"] as const) {
    test(`tier ${tier}: intermittent ${type} output travels from the mouth, even behind a distant item`, () => {
      const {
        build: { machines: m, belts },
      } = buildRig();
      const source = m.add(type, 0, 0, 0, 0, null, "coal");
      const sink = m.add("storage", 20, 0, 0, 0, null);
      const { id } = belts.add(
        { from: source.id, fromPort: type === "extractor" ? 0 : 1, to: sink.id, toPort: 0 },
        20,
        10,
        tier,
      );
      const belt = belts.all.get(id)!;
      function supply() {
        if (type === "extractor") source.stored = 1;
        else source.items.coal = 1;
      }
      supply();
      belts.tick(dt);
      const travel = flowSpeed(belt) * dt;
      for (let i = 0; i < Math.floor(15 / travel); i++) belts.tick(dt);
      supply();
      belts.tick(dt);
      expect(belt.items[0]!.d).toBeGreaterThan(14);
      expect(belt.items[1]!.d).toBe(0);
      for (let i = 0; i < Math.floor(19 / travel); i++) belts.tick(dt);
      expect(sink.items.coal).toBe(1);
      expect(belt.items).toHaveLength(1);
      for (let i = 0; i < Math.ceil(2 / travel); i++) belts.tick(dt);
      expect(sink.items.coal).toBe(2);
      expect(belt.items).toHaveLength(0);
    });
  }
}
test("a jam far downstream cannot pull a fresh item forward", () => {
  const {
    build: { machines: m, belts },
  } = buildRig();
  const source = m.add("storage", 0, 0, 0, 0, null);
  const sink = m.add("storage", 20, 0, 0, 0, null);
  sink.items.logs = 600;
  belts.add({ from: source.id, fromPort: 1, to: sink.id, toPort: 0 }, 20, 10);
  source.items.coal = 2;
  for (let i = 0; i < 300; i++) belts.tick(dt);
  source.items.coal = 1;
  belts.tick(dt);
  expect(belts.list()[0]!.items.map((i) => i.d)).toEqual([20, 20 - BELT.ITEM_SPACING, 0]);
});
