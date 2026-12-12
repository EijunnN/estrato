import { expect, test } from "bun:test";
import { BlueprintSystem } from "../../../src/server/blueprints/BlueprintSystem";
import { Frontier } from "../../../src/server/frontier/Frontier";
import { countPieces } from "../../../src/shared/blueprints/blueprint";
import { blueprintCost } from "../../../src/shared/blueprints/transform";
import type { ItemId } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { block } from "../blueprints/module";
import { frontierRig } from "./rig";

const AT = { x: 4, y: 2, z: -12, rot: 0 };
const COST = blueprintCost(block) as Record<ItemId, number>;
const ITEMS = Object.keys(COST) as ItemId[];

/** A powered roboport with four bots and a storage holding exactly what the blueprint costs, plus 7 spare coal. */
function yard(stock: Partial<Record<ItemId, number>> = COST) {
  const rig = frontierRig();
  const tower = rig.add("roboport", 34, -12, { input: { constructor_bot: 4 } });
  rig.feed(tower);
  const store = rig.add("storage", 30, -34, { items: { ...stock, coal: 7 } });
  const ana = rig.join("Ana", AT.x, AT.z);
  rig.run(0.3); // the tower gets its power
  const { machines, structures, belts } = rig.build;
  /** Units of `item` standing in the world as built pieces (the yard's own generator and storage aside). */
  const built = (item: ItemId) => {
    if (item === "foundation") return structures.all.size;
    if (item === "cable") return [...machines.cables.values()].reduce((n, c) => n + c.cost, 0) - 3;
    if (item === "belt" || item === "belt2")
      return [...belts.all.values()]
        .filter((b) => (b.tier === 2) === (item === "belt2"))
        .reduce((n, b) => n + b.cost, 0);
    const own = item === "generator" || item === "storage" ? 1 : 0;
    return [...machines.all.values()].filter((m) => MACHINES[m.type].item === item).length - own;
  };
  /** Nothing made, nothing lost: what storages and towers hold plus what stands equals the stock. */
  const held = (i: ItemId) => [...machines.all.values()].reduce((n, m) => n + (m.items[i] ?? 0), 0);
  const conserved = () => ITEMS.every((i) => held(i) + built(i) === (stock[i] ?? 0));
  const jobs = () => rig.frontier.robots.views();
  return { ...rig, tower, store, ana, built, held, conserved, jobs };
}

test("bots build a whole blueprint piece by piece from a nearby storage: floors first, links last", () => {
  const y = yard();
  expect(y.frontier.robots.stamp(y.ana, block, AT)).toBeNull();
  expect(ITEMS.map((i) => y.store.items[i] ?? 0).every((n) => n === 0)).toBe(true); // reserved at once
  expect([y.store.items.coal, y.jobs()[0]?.pieces.length, y.build.structures.all.size]).toEqual([
    7,
    countPieces(block),
    0,
  ]);
  expect(y.deps.busy?.(y.tower.id)).toContain("obras en curso");
  const seen: number[] = [];
  for (let t = 0; t < 90 && y.jobs().length; t++) {
    y.run(0.5);
    seen.push(y.jobs()[0]?.done.length ?? countPieces(block));
    if (y.build.structures.all.size < 6) expect(y.built("smelter") + y.built("pole")).toBe(0);
    if (y.built("smelter") + y.built("pole") + y.built("generator") < 4) expect(y.build.belts.all.size).toBe(0);
  }
  expect(new Set(seen).size).toBeGreaterThan(5); // progressive, not all at once
  expect(y.last("robot_end")).toEqual({ t: "robot_end", job: 1 });
  expect(ITEMS.map((i) => [i, y.built(i)])).toEqual(ITEMS.map((i) => [i, COST[i]]));
  expect([y.conserved(), y.tower.items, y.held("coal")]).toEqual([true, {}, 7]);
  const made = [...y.build.machines.all.values()];
  expect(made.filter((m) => m.type === "smelter").map((m) => m.recipe)).toEqual(["ferrite_ingot", "ferrite_ingot"]);
  expect(made.find((m) => m.type === "smart_splitter")?.filters).toEqual(["none", "ferrite_ingot", "overflow"]);
  expect(y.all("robot_fly").length).toBeGreaterThanOrEqual(countPieces(block));
  expect(y.all("robot_piece").every((m) => m.ok)).toBe(true);
  expect(y.deps.busy?.(y.tower.id)).toBeNull();
});

test("cancelling half way gives back exactly what was not built; players leaving changes nothing", () => {
  const y = yard();
  y.frontier.robots.stamp(y.ana, block, AT);
  y.players.length = 0; // everyone disconnects: the bots keep working
  y.run(4);
  const done = y.jobs()[0]?.done.length ?? 0;
  expect(done).toBeGreaterThan(0);
  expect(done).toBeLessThan(countPieces(block));
  y.frontier.handle(y.ana, { t: "robot_cancel", id: 1 } as never);
  expect([y.jobs(), y.last("robot_end")?.reason]).toEqual([[], "Obra cancelada por Ana"]);
  expect(y.conserved()).toBe(true);
  const standing = y.build.structures.all.size + y.build.machines.all.size;
  y.run(5); // bots that were in the air build nothing more
  expect([y.build.structures.all.size + y.build.machines.all.size, y.conserved()]).toEqual([standing, true]);
  y.frontier.handle(y.ana, { t: "robot_cancel", id: 1 } as never);
  expect(y.last("robot_result")).toMatchObject({ ok: false });
});

test("a piece that cannot be placed any more is skipped and its materials come back", () => {
  const y = yard();
  y.frontier.robots.stamp(y.ana, block, AT);
  const spot = y.jobs()[0]?.pieces.find((p) => p.type === "generator");
  if (!spot) throw new Error("no generator in the job");
  while (y.build.structures.all.size < 6) y.run(0.1);
  y.add("pole", spot.x, spot.z, { y: spot.y }); // someone builds where the blueprint's generator goes
  y.run(60);
  expect(y.jobs()).toEqual([]);
  expect(y.last("robot_end")?.reason).toContain("sin colocar");
  expect([y.built("generator"), y.held("generator"), y.built("smelter")]).toEqual([0, 1, 2]);
  expect(y.all("robot_piece").filter((m) => !m.ok).length).toBe(2); // the generator and its cable
  expect(y.conserved()).toBe(false); // the stranger's pole is not the yard's…
  expect(y.held("pole") + y.built("pole")).toBe(2); // …it is the only extra piece
  expect(ITEMS.filter((i) => i !== "pole").every((i) => y.held(i) + y.built(i) === COST[i])).toBe(true);
});

test("a restart in the middle of a job resumes it: same pieces, no item lost or doubled", () => {
  const y = yard();
  y.frontier.robots.stamp(y.ana, block, AT);
  y.run(3);
  const saved = structuredClone(y.frontier.save());
  expect(saved.robots?.jobs?.length).toBe(1);
  const again = new Frontier(y.build, y.deps, () => false);
  again.load(saved);
  expect(again.robots.views()[0]?.done).toEqual(saved.robots?.jobs?.[0]?.view.done as number[]);
  for (let t = 0; t < 600 && again.robots.views().length; t++) {
    y.build.tick(0.1);
    again.tick(0.1, []);
  }
  expect(again.robots.views()).toEqual([]);
  expect(ITEMS.map((i) => y.built(i))).toEqual(ITEMS.map((i) => COST[i]));
  expect(y.conserved()).toBe(true);
});

test("no tower, no bots, no power or not enough in the storages: nothing is taken and the reason is given", () => {
  const short = yard({ ...COST, belt: COST.belt - 1 });
  expect(short.frontier.robots.stamp(short.ana, block, AT)).toContain("En los almacenes de la zona faltan");
  expect([short.store.items.foundation, short.jobs()]).toEqual([6, []]);
  const y = yard();
  y.tower.input.constructor_bot = 0;
  expect(y.frontier.robots.stamp(y.ana, block, AT)).toContain("Ninguna torre");
  y.tower.input.constructor_bot = 2;
  expect(y.frontier.robots.stamp(y.ana, block, { ...AT, x: AT.x + 300 })).toContain("Ninguna torre");
  y.tower.standby = true;
  y.run(0.3);
  expect(y.frontier.robots.stamp(y.ana, block, AT)).toContain("Ninguna torre");
  expect(y.conserved()).toBe(true);
});

test("Estampar con Robots: asked for, or by itself when the player lacks what the storages have", () => {
  const y = yard();
  const prints = new BlueprintSystem(y.build, y.deps);
  prints.handle(y.ana, { t: "bp_save", bp: block });
  prints.handle(y.ana, { t: "bp_stamp", id: block.id, ...AT }); // empty pockets
  expect(y.last("bp_result")).toMatchObject({ ok: true, robots: true, placed: countPieces(block) });
  expect([y.jobs().length, y.build.machines.all.size]).toEqual([1, 3]);
  y.frontier.handle(y.ana, { t: "robot_cancel", id: 1 } as never);
  y.ana.inventory = { ...COST };
  prints.handle(y.ana, { t: "bp_stamp", id: block.id, ...AT, robots: true });
  expect([y.jobs().length, y.ana.inventory]).toEqual([1, COST]); // the storages pay, not the player
  y.run(60);
  expect([y.jobs(), y.conserved()]).toEqual([[], true]);
});

test("on uneven ground the slabs chain from the first one down, as when stamped by hand: none is given up", () => {
  const rig = frontierRig({ seed: 3912716618 });
  const tower = rig.add("roboport", 70, -140, { input: { constructor_bot: 6 } });
  rig.feed(tower);
  rig.add("storage", 58, -146, { items: { ...COST } });
  const at = { x: 40, y: rig.world.height(40, -128), z: -128, rot: 0 };
  // Alone, two of the six slabs would sit a step higher than the plan: the hill rises under them.
  expect(new Set([32, 40, 48].map((x) => Math.round(rig.world.height(x, -124)))).size).toBeGreaterThan(1);
  rig.run(0.3);
  expect(rig.frontier.robots.stamp(rig.join("Ana", 46, -124), block, at)).toBeNull();
  const job = rig.frontier.robots.views()[0];
  for (let t = 0; t < 120 && rig.frontier.robots.views().length; t++) rig.run(0.5);
  expect([job?.done.length, job?.failed, rig.build.structures.all.size]).toEqual([countPieces(block), [], 6]);
  expect(new Set([...rig.build.structures.all.values()].map((s) => s.y)).size).toBe(1);
  expect(rig.last("robot_end")).toEqual({ t: "robot_end", job: 1 });
});
