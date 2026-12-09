import { expect, test } from "bun:test";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

test("an extractor on the toxic pocket's titanium deposit drills titanium ore, and a smelter makes ingots of it", () => {
  const world = new WorldGen(5); // buildRig's world
  const d = world.depositsNear(world.toxic.anchor.x, world.toxic.anchor.z, 5).find((n) => n.type === "titanium");
  if (!d) throw new Error("the toxic pocket holds titanium");
  const { build, p } = buildRig({ extractor: 1, titanium_ore: 10 });
  p.state.x = d.x + 4;
  p.state.z = d.z;
  build.handle(p, { t: "build", item: "extractor", x: d.x, z: d.z, rot: 0 });
  const ex = [...build.machines.all.values()].find((m) => m.type === "extractor");
  expect([ex?.node, ex?.ore]).toEqual([d.id, "titanium_ore"]);
  const gen = build.machines.add("generator", 40, 40, 0, 30, null);
  const sm = build.machines.add("smelter", 60, 40, 0, 30, null);
  gen.fuel.coal = 5;
  build.machines.addCable(gen.id, sm.id, 4);
  p.state.x = sm.x + 4;
  p.state.z = sm.z;
  build.handle(p, { t: "machine", id: sm.id, op: "load", item: "titanium_ore" });
  for (let t = 0; t < 15.05; t += 0.1) build.tick(0.1);
  // 3 s per ingot: five in 15 s.
  expect([sm.recipe, sm.output.titanium_ingot, sm.input.titanium_ore]).toEqual(["titanium_ingot", 5, 5]);
});
