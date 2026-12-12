import { expect, test } from "bun:test";
import { alignment } from "../../../src/client/build/AlignmentGuides";
import { nudge } from "../../../src/client/build/nudge";
import { copyConfig, pasteConfig } from "../../../src/client/quick/machineConfig";
import { nextVariant } from "../../../src/shared/build/families";
import { buildRig } from "../../support/buildRig";

test("cycle only stocked variants, nudge in camera axes", () => {
  expect(nextVariant("wall", { door_wall: 2 })).toBe("door_wall");
  expect(nextVariant("belt2", { belt: 1 })).toBe("belt");
  expect(nextVariant("splitter", { splitter: 1 })).toBeNull();
  expect(nudge(Math.PI / 2, 1, 0, 0.5).x).toBe(-0.5);
  expect(nudge(0, 1, 0).z).toBe(-1);
});
test("guides exclude other floors and distant machines", () => {
  const m = { type: "storage" as const, x: 0, z: 0, rot: 0, y: 0 };
  const match = alignment({ ...m, x: 0.3, z: 8 }, [m, { ...m, x: 0.3, y: 2 }, { ...m, x: 0.3, z: 35 }], {
    height: () => 0,
  });
  expect(match.x?.offset).toBeCloseTo(-0.3);
  expect(match.z).toBeUndefined();
});
test("copy smelting and railway settings", () => {
  const { build } = buildRig();
  const a = build.machines.add("smelter", 0, 0, 0, 30, null);
  a.recipe = "copper_ingot";
  const b = build.machines.add("train_station", 5, 0, 0, 30, null);
  b.trainMode = "unload";
  b.trainLine = 3;
  const paste = (m: typeof a) => {
    const cfg = copyConfig(m);
    if (typeof cfg === "string") throw Error(cfg);
    return pasteConfig(cfg, m);
  };
  expect(paste(a)).toEqual([{ t: "machine", id: a.id, op: "recipe", recipe: a.recipe }]);
  expect(paste(b)).toEqual([
    { t: "train", id: b.id, op: "mode", mode: "unload" },
    { t: "train", id: b.id, op: "line", line: 3 },
  ]);
});

test("ports align independently of centers", () => {
  const m = { type: "storage" as const, x: 0, z: 0, rot: 0, y: 0 };
  const match = alignment({ ...m, x: 4.8, z: 8 }, [m], { height: () => 0 });
  expect(match.x?.port).toBe(true);
  expect(match.x?.offset).toBeCloseTo(-0.02);
});
