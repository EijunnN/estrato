import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../../src/server/state/players";
import type { MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

const run = (build: BuildSystem, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) build.tick(0.1);
};
/** Lay a belt with the real rules; fail the test if they refuse it. */
const lay = (build: BuildSystem, p: ServerPlayer, a: MachineState, aPort: number, b: MachineState, bPort: number) => {
  const before = build.belts.all.size;
  build.handle(p, { t: "belt", a: a.id, aPort, b: b.id, bPort });
  expect([a.type, aPort, b.type, bPort, build.belts.all.size]).toEqual([a.type, aPort, b.type, bPort, before + 1]);
};
/** Walk up to a machine and pick its recipe. */
const pick = (build: BuildSystem, p: ServerPlayer, m: MachineState, recipe: string) => {
  p.state.x = m.x + 3;
  p.state.z = m.z + 3;
  build.handle(p, { t: "machine", id: m.id, op: "recipe", recipe });
};

/**
 * Two lines feeding one assembler at the origin (facing +Z: ingredient mouths
 * at (-3.2, ∓1.1) on -X, the part leaves at (3.2, 0) on +X) and a storage after it.
 */
function assemblerRig(inventory: ServerPlayer["inventory"] = { belt: 120 }) {
  const { build, p, sent } = buildRig(inventory);
  const m = build.machines;
  const asm = m.add("assembler", 0, 0, 0, 30, null);
  const st = m.add("storage", 14, 0, 0, 30, null); // input at (11.6, 0) facing -X
  lay(build, p, asm, 2, st, 0);
  return { build, p, sent, m, asm, st };
}

test("ferrite and copper lines, each through its smelter, make circuits on their own and store them", () => {
  const { build, p, m, asm, st } = assemblerRig();
  const fe = m.add("extractor", -30, -10, 0, 30, null); // output at (-26.8, -10.5) facing +X
  const cu = m.add("extractor", -30, 10, 0, 30, null, "copper_ore");
  const smFe = m.add("smelter", -16, -10, 0, 30, null);
  const smCu = m.add("smelter", -16, 10, 0, 30, null);
  lay(build, p, fe, 0, smFe, 0);
  lay(build, p, cu, 0, smCu, 0);
  lay(build, p, smFe, 1, asm, 0);
  lay(build, p, smCu, 1, asm, 1);
  // One generator covers the two smelters and the assembler (60 + 60 + 120 kW); the extractors start full.
  const gen = m.add("generator", -16, -26, 0, 30, null);
  gen.fuel.coal = 10;
  for (const c of [smFe, smCu, asm]) m.addCable(gen.id, c.id, 4);
  fe.stored = 60;
  cu.stored = 60;
  pick(build, p, asm, "circuit");
  expect(asm.recipe).toBe("circuit");
  run(build, 90);
  expect(st.items.circuit ?? 0).toBeGreaterThan(8);
  expect(Object.keys(st.items)).toEqual(["circuit"]); // only what the assembler makes reaches the storage
  run(build, 240);
  // 60 copper make 30 circuits (2 each), using 30 of the 60 ferrite: the rest waits, nothing is lost.
  expect(st.items).toEqual({ circuit: 30 });
  const ferrite = [smFe.input, smFe.output, asm.input].reduce((n, inv) => n + (inv.ferrite_ingot ?? 0), 0);
  const riding = [...build.belts.all.values()].flatMap((b) => b.items).filter((i) => i.item === "ferrite_ingot");
  expect(ferrite + riding.length).toBe(30);
  expect(asm.input.copper_ingot ?? 0).toBe(0);
});

test("one ingredient filling up (60) never keeps the other out", () => {
  const { build, p, m, asm } = assemblerRig();
  const ingots = m.add("storage", -16, -8, 0, 30, null); // output at (-13.6, -8) facing +X
  const coal = m.add("storage", -16, 8, 0, 30, null);
  ingots.items = { ferrite_ingot: 90 };
  coal.items = { coal: 20 };
  lay(build, p, ingots, 1, asm, 0);
  lay(build, p, coal, 1, asm, 1);
  pick(build, p, asm, "steel_beam"); // no power: nothing is used up
  run(build, 90);
  expect(asm.input).toEqual({ ferrite_ingot: 60, coal: 20 });
  expect(build.belts.at(asm.id, 0)?.items.length ?? 0).toBeGreaterThan(5); // the rest queues on its belt
  expect(coal.items.coal ?? 0).toBe(0);
});

test("loading by hand, collecting, and changing the recipe give everything back (or change nothing)", () => {
  const { build, p, asm } = assemblerRig({ belt: 40, ferrite_ingot: 30, coal: 10, copper_ingot: 5 });
  const use = (op: "load" | "take", item?: "ferrite_ingot" | "coal" | "copper_ingot") =>
    build.handle(p, { t: "machine", id: asm.id, op, ...(item ? { item } : {}) });
  p.state.x = 3;
  use("load", "ferrite_ingot");
  expect(asm.input).toEqual({}); // no recipe yet: nothing goes in
  pick(build, p, asm, "steel_beam");
  use("load", "ferrite_ingot");
  use("load", "coal");
  use("load", "copper_ingot"); // not in this recipe
  expect(asm.input).toEqual({ ferrite_ingot: 30, coal: 10 });
  asm.output = { steel_beam: 3 };
  p.inventory.ferrite_ingot = 990; // 30 more would not fit: the change is refused
  pick(build, p, asm, "circuit");
  expect([asm.recipe, asm.input]).toEqual(["steel_beam", { ferrite_ingot: 30, coal: 10 }]);
  p.inventory.ferrite_ingot = 0;
  pick(build, p, asm, "circuit");
  expect([asm.recipe, asm.input, asm.output]).toEqual(["circuit", {}, { steel_beam: 3 }]);
  expect(p.inventory).toMatchObject({ ferrite_ingot: 30, coal: 10 });
  use("take");
  expect([asm.output, p.inventory.steel_beam]).toEqual([{}, 3]);
});

test("dismantling an assembler returns its kit, both ingredients, what it made, its cable and its belts", () => {
  const { build, p, m, asm } = assemblerRig({ belt: 120, cable: 0 });
  const gen = m.add("generator", 0, -14, 0, 30, null);
  m.addCable(gen.id, asm.id, 4);
  asm.recipe = "circuit";
  asm.input = { ferrite_ingot: 7, copper_ingot: 12 };
  asm.output = { circuit: 5 };
  const cost = build.belts.at(asm.id, 2)?.cost ?? 0;
  const belts = p.inventory.belt ?? 0;
  p.state.x = 3;
  build.handle(p, { t: "machine", id: asm.id, op: "dismantle" });
  expect(m.all.has(asm.id)).toBe(false);
  expect(p.inventory).toMatchObject({
    ...{ assembler: 1, ferrite_ingot: 7, copper_ingot: 12, circuit: 5, cable: 4 },
    belt: belts + cost,
  });
});

test("the assembler makes power cells from a titanium ingot and two circuits (5 s each)", () => {
  const { build, p, m, asm, st } = assemblerRig();
  const gen = m.add("generator", -16, -26, 0, 30, null);
  gen.fuel.coal = 10;
  m.addCable(gen.id, asm.id, 4);
  pick(build, p, asm, "power_cell");
  expect(asm.recipe).toBe("power_cell");
  asm.input = { titanium_ingot: 3, circuit: 6 };
  run(build, 30);
  expect(st.items).toEqual({ power_cell: 3 });
  expect(asm.input).toEqual({ titanium_ingot: 0, circuit: 0 });
});
