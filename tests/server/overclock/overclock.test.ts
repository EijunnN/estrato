import { expect, test } from "bun:test";
import { contents } from "../../../src/server/machines/consumers";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { OverclockSystem } from "../../../src/server/overclock/OverclockSystem";
import type { ServerPlayer } from "../../../src/server/state/players";
import { MACHINES } from "../../../src/shared/data/machines";
import { SMELTING } from "../../../src/shared/data/production/smelting";
import type { MachineState, ServerMsg } from "../../../src/shared/net/protocol";
import { drawOf, OVERCLOCK } from "../../../src/shared/overclock/overclock";
import { networkStats } from "../../../src/shared/rules/network";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig, standing } from "../../support/buildRig";

/** An extractor and a smelter at 0, 1 or 2 cores, each on a generator of its own with plenty of coal. */
function plant(level: 0 | 1 | 2) {
  const sim = new MachineSim(() => 0);
  const drill = sim.add("extractor", 10, 0, 0, 0, null);
  const smelter = sim.add("smelter", 0, 10, 0, 0, null);
  smelter.recipe = SMELTING[0]!.id;
  smelter.input = { [SMELTING[0]!.input]: 60 };
  const gens = [drill, smelter].map((m, i) => {
    const gen = sim.add("generator", -10, i * 20, 0, 0, null);
    gen.fuel.coal = 50;
    m.overclock = level;
    sim.addCable(gen.id, m.id, 2);
    return gen;
  });
  for (let t = 0; t < 10 - 1e-9; t += 0.05) sim.tick(0.05);
  return { gens, drill, smelter };
}

test("one core runs a machine at 150 % for 1.7× the power, two at 200 % for 2.6×", () => {
  const base = plant(0);
  const made = (m: MachineState) => Object.values(m.output).reduce((n, v) => n + (v ?? 0), 0) + m.progress;
  for (const level of [0, 1, 2] as const) {
    const { gens, drill, smelter } = plant(level);
    expect(drill.stored / base.drill.stored).toBeCloseTo(OVERCLOCK.SPEED[level], 5);
    expect(made(smelter) / made(base.smelter)).toBeCloseTo(OVERCLOCK.SPEED[level], 5);
    const kw = [drill, smelter].map((m) => MACHINES[m.type].drawKW * OVERCLOCK.POWER[level]);
    expect(gens.map((g) => g.load)).toEqual(kw.map((k) => expect.closeTo(k / MACHINES.generator.outputKW, 3)));
    expect(drawOf(drill)).toBeCloseTo(MACHINES.extractor.drawKW * [1, 1.7, 2.6][level]!, 6);
    expect(networkStats([...gens, drill, smelter]).demandKW).toBeCloseTo(kw[0]! + kw[1]!, 3);
  }
});

function clockRig(inventory: ServerPlayer["inventory"]) {
  const sent: ServerMsg[] = [];
  const sim = new MachineSim();
  const p = standing(1, inventory);
  const give = (q: ServerPlayer, item: "overclock_core", n: number) => {
    q.inventory[item] = (q.inventory[item] ?? 0) + n;
    return n;
  };
  const deps = {
    world: new WorldGen(5),
    now: () => 0,
    send: (_: ServerPlayer, m: ServerMsg) => sent.push(m),
    broadcast: (m: ServerMsg) => sent.push(m),
    give,
    fits: (q: ServerPlayer) => (q.inventory.overclock_core ?? 0) < 3,
    syncInventory: () => {},
  };
  const oc = new OverclockSystem(deps, () => sim);
  const why = () => sent.flatMap((m) => (m.t === "built" && !m.ok ? [m.reason] : []));
  return { sim, p, oc, why };
}

test("cores go into a machine one at a time (two at most) and come back out, all checked by the server", () => {
  const { sim, p, oc, why } = clockRig({ overclock_core: 3 });
  const sm = sim.add("smelter", 2, 0, 0, 0, null);
  const gen = sim.add("generator", -3, 0, 0, 0, null);
  const far = sim.add("assembler", 60, 0, 0, 0, null);
  const insert = (id: number) => oc.handle(p, { t: "overclock", id, op: "insert" });
  insert(sm.id);
  expect([sm.overclock, p.inventory.overclock_core]).toEqual([1, 2]);
  insert(sm.id);
  insert(sm.id);
  insert(gen.id);
  insert(far.id);
  expect([sm.overclock, p.inventory.overclock_core]).toEqual([2, 1]);
  expect(why()).toEqual(["Ya tiene sus dos núcleos", "Esta máquina no admite núcleos", "Demasiado lejos"]);
  oc.handle(p, { t: "overclock", id: sm.id, op: "remove" });
  expect([sm.overclock, p.inventory.overclock_core]).toEqual([1, 2]);
  oc.handle(p, { t: "overclock", id: sm.id, op: "remove" });
  oc.handle(p, { t: "overclock", id: sm.id, op: "remove" });
  expect([sm.overclock, p.inventory.overclock_core, why().at(-1)]).toEqual([0, 3, "No tiene núcleos"]);
  insert(sm.id);
  p.inventory.overclock_core = 3; // no room for a fourth (fits)
  oc.handle(p, { t: "overclock", id: sm.id, op: "remove" });
  expect([sm.overclock, p.inventory.overclock_core, why().at(-1)]).toEqual([1, 3, "Inventario lleno"]);
  p.inventory.overclock_core = 0;
  insert(sm.id);
  expect(why().at(-1)).toBe("No llevas ningún Núcleo Estrático");
});

test("dismantling an overclocked machine gives its cores back", () => {
  const { build, p } = buildRig({ smelter: 1 });
  build.handle(p, { t: "build", item: "smelter", x: 6, z: 2, rot: 0 });
  const sm = [...build.machines.all.values()][0]!;
  sm.overclock = 2;
  expect(contents(sm)).toContainEqual(["overclock_core", 2]);
  build.handle(p, { t: "machine", id: sm.id, op: "dismantle" });
  expect([build.machines.all.size, p.inventory.smelter, p.inventory.overclock_core]).toEqual([0, 1, 2]);
});
