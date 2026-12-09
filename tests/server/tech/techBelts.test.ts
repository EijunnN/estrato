import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import { TechSystem } from "../../../src/server/tech/TechSystem";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

const run = (build: BuildSystem, tech: TechSystem, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) {
    build.tick(0.1);
    tech.tick(0.1);
  }
};

/** A room's research and a build rig whose nexuses feed it. */
function rig(inventory = {}) {
  const heard: ServerMsg[] = [];
  const tech = new TechSystem({ send: () => {}, broadcast: (m) => heard.push(m), syncInventory: () => {} });
  return { tech, heard, ...buildRig(inventory, tech) };
}

test("extractor → smelter → belt → nexus researches on its own and unlocks the technology for everyone", () => {
  const { build, p, tech, heard } = rig({ belt: 40 });
  const m = build.machines;
  const ex = m.add("extractor", 0, 0, 0, 30, null);
  ex.stored = 60;
  const sm = m.add("smelter", 12, 0, 0, 30, null);
  const nexus = m.add("nexus", 24, 0, 0, 30, null);
  const gen = m.add("generator", 12, -12, 0, 30, null);
  gen.fuel.logs = 20;
  m.addCable(gen.id, sm.id, 3);
  build.handle(p, { t: "belt", a: ex.id, aPort: 0, b: sm.id, bPort: 0 });
  build.handle(p, { t: "belt", a: sm.id, aPort: 1, b: nexus.id, bPort: 0 });
  expect(build.belts.all.size).toBe(2);
  tech.select("logistics");
  run(build, tech, 20);
  const partial = tech.state.progress.logistics?.ferrite_ingot ?? 0;
  expect(partial).toBeGreaterThan(0);
  expect(partial).toBeLessThan(30);
  expect(heard.some((h) => h.t === "tech" && (h.tech.progress.logistics?.ferrite_ingot ?? 0) > 0)).toBe(true);
  run(build, tech, 60);
  expect(tech.state.unlocked).toEqual(["logistics"]);
  expect(heard).toContainEqual({ t: "techUnlocked", tech: "logistics", by: null });
  // With no research running the nexus takes nothing more: the line backs up behind it.
  run(build, tech, 30);
  const belt = [...build.belts.all.values()].find((b) => b.to === nexus.id);
  expect(belt?.items.length ?? 0).toBeGreaterThan(0);
  expect(belt?.items.every((it) => it.item === "ferrite_ingot")).toBe(true);
});

test("a nexus takes by belt only what the active research still needs", () => {
  const { build, p, tech } = rig({ belt: 30 });
  tech.state.progress.logistics = { ferrite_ingot: 29 };
  tech.select("logistics");
  tech.deliver("ferrite_ingot");
  tech.select("distribution");
  const st = build.machines.add("storage", 0, 0, 0, 30, null);
  st.items = { ferrite_ingot: 50, copper_ingot: 10, belt: 4 };
  const nexus = build.machines.add("nexus", 12, 0, 0, 30, null);
  build.handle(p, { t: "belt", a: st.id, aPort: 1, b: nexus.id, bPort: 0 });
  run(build, tech, 120);
  expect(tech.state.progress.distribution).toEqual({ ferrite_ingot: 40, belt: 4 });
  // What it does not need never leaves the storage (storage only sends what the line's end takes).
  expect(st.items).toEqual({ ferrite_ingot: 10, copper_ingot: 10 });
});
