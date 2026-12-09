import { expect, test } from "bun:test";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

test("an extractor built on a copper deposit drills copper ore, and a smelter turns it into copper ingots", () => {
  const { build, p, sent } = buildRig({ extractor: 1, belt: 40 });
  // buildRig's world is WorldGen(5): there is always copper within the scanner's reach.
  const dep = new WorldGen(5).depositsNear(0, 0, 320).find((d) => d.type === "copper");
  if (!dep) throw new Error("no copper near the spawn");
  p.state.x = dep.x + 6;
  p.state.z = dep.z;
  build.handle(p, { t: "build", item: "extractor", x: dep.x, z: dep.z, rot: 0 });
  expect(sent.find((s) => s.t === "built")).toEqual({ t: "built", ok: true });
  const ex = [...build.machines.all.values()].find((x) => x.type === "extractor");
  expect([ex?.node, ex?.ore]).toEqual([dep.id, "copper_ore"]);

  const m = build.machines;
  const cu = m.add("extractor", 0, 0, 0, 30, null, "copper_ore");
  const sm = m.add("smelter", 12, 0, 0, 30, null);
  const st = m.add("storage", 24, 0, 0, 30, null);
  const gen = m.add("generator", 12, -12, 0, 30, null);
  gen.fuel.coal = 5;
  m.addCable(gen.id, sm.id, 3);
  p.state.x = 12; // belts are laid from nearby
  p.state.z = 0;
  build.handle(p, { t: "belt", a: cu.id, aPort: 0, b: sm.id, bPort: 0 });
  build.handle(p, { t: "belt", a: sm.id, aPort: 1, b: st.id, bPort: 0 });
  expect(build.belts.all.size).toBe(2);
  cu.stored = 20;
  for (let t = 0; t < 70; t += 0.1) build.tick(0.1);
  expect(sm.recipe).toBe("copper_ingot");
  expect(st.items).toEqual({ copper_ingot: 20 });
});
