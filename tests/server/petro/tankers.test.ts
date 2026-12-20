import { expect, test } from "bun:test";
import { TANKER } from "../../../src/shared/trains/motion";
import { trainRig } from "../../support/trainRig";

/** Two stations 300 m apart on line 1, a liquid station by each, a train with a tank wagon waiting at the first. */
function line() {
  const rig = trainRig({ train: 1, tank_wagon: 2 });
  const { build, station, pillar, join, say, gen } = rig;
  const a = station(0, 0, 0, { trainMode: "load", trainLine: 1 });
  const b = station(300, 0, 0, { trainMode: "unload", trainLine: 1 });
  const mid = pillar(150, 0);
  join(a, mid);
  join(mid, b);
  const dock = (x: number) => {
    const d = build.machines.add("fluid_dock", x, 12, 0, 0, null);
    build.machines.addCable(gen.id, d.id, 1);
    return d;
  };
  const [from, to] = [dock(0), dock(300)];
  say({ t: "train", id: a.id, op: "deploy" });
  return { ...rig, a, b, from, to };
}

test("a tank wagon carries crude between two liquid stations: loaded at one, emptied at the other, nothing lost", () => {
  const { build, p, a, b, from, to, say, trains, until, run } = line();
  const train = () => trains()[0]!;
  // No wagon yet: the liquid station has nothing to fill.
  Object.assign(from, { water: 3000, fluid: "crude" });
  run(5);
  expect([from.water, train().tank]).toEqual([3000, undefined]);
  say({ t: "train", id: a.id, op: "tanker" });
  expect([p.inventory.tank_wagon, train().tank]).toEqual([1, { fluid: null, litres: 0 }]);
  // Each liquid station does what its train station does.
  run(1);
  expect([from.trainMode, to.trainMode]).toEqual(["load", "unload"]);
  until(() => train().at === b.id && (train().tank?.litres ?? 0) === 0, 400);
  expect(train().at).toBe(b.id);
  expect([Math.round(to.water), to.fluid, from.water, train().tank]).toEqual([
    3000,
    "crude",
    0,
    { fluid: null, litres: 0 },
  ]);
  // Empty, it goes back for more: a liquid-only train needs no cargo to keep its round.
  Object.assign(from, { water: 1200, fluid: "crude" });
  until(() => train().at === a.id && (train().tank?.litres ?? 0) > 0, 400);
  expect(train().tank?.fluid).toBe("crude");
  expect(build.pipes.list()).toEqual([]);
});

test("a wagon holds one fluid and 3,000 L; a full or foreign liquid station sends nothing astray", () => {
  const { p, a, b, from, to, say, trains, until, run, sent } = line();
  const train = () => trains()[0]!;
  say({ t: "train", id: a.id, op: "tanker" });
  Object.assign(from, { water: 3000, fluid: "fuel" });
  Object.assign(to, { water: 2600, fluid: "fuel" });
  until(() => train().at === b.id, 400);
  run(40);
  // Only 400 L fit at the far end: the rest stays in the wagon, and the train says the destination is full.
  expect([Math.round(to.water), Math.round(train().tank?.litres ?? 0)]).toEqual([3000, 2600]);
  expect(train().tank?.litres).toBeLessThanOrEqual(TANKER.CAPACITY);
  // A station holding another fluid takes none of it.
  Object.assign(to, { water: 500, fluid: "acid" });
  run(20);
  expect([to.water, to.fluid, Math.round(train().tank?.litres ?? 0)]).toEqual([500, "acid", 2600]);
  // A wagon with fluid in it is neither uncoupled nor taken back with its train.
  say({ t: "train", id: b.id, op: "tanker" });
  say({ t: "train", id: b.id, op: "retire" });
  expect(sent.filter((m) => m.t === "built" && !m.ok)).toHaveLength(2);
  expect([trains().length, p.inventory.tank_wagon]).toEqual([1, 1]);
  // Emptied, the wagon goes back to whoever takes it, and the train with it.
  to.water = 0;
  to.fluid = null;
  until(() => train().at !== null && train().tank?.litres === 0, 600);
  expect([train().tank?.litres, Math.round(to.water)]).toEqual([0, 2600]);
  say({ t: "train", id: train().at ?? b.id, op: "retire" });
  expect([trains().length, p.inventory.tank_wagon, p.inventory.train]).toEqual([0, 2, 1]);
});

test("tank wagons survive a save, and a damaged one loads empty rather than wrong", () => {
  const { build, a, from, say, trains, run } = line();
  say({ t: "train", id: a.id, op: "tanker" });
  Object.assign(from, { water: 800, fluid: "naphtha" });
  run(8);
  const saved = structuredClone(build.railway.save());
  expect(saved.trains[0]?.tank).toEqual({ fluid: "naphtha", litres: Math.round(trains()[0]!.tank!.litres) });
  const again = trainRig();
  again.build.machines.load(structuredClone(build.machines.save()));
  again.build.railway.load({
    ...saved,
    trains: [
      saved.trains[0],
      { ...saved.trains[0], id: 9, at: null, tank: { fluid: "lava", litres: 1e9 } },
      { ...saved.trains[0], id: 10, at: null, tank: { fluid: "fuel", litres: 1e9 } },
    ],
  });
  expect(again.trains().map((t) => t.tank)).toEqual([
    { fluid: "naphtha", litres: saved.trains[0]!.tank!.litres },
    { fluid: null, litres: 0 },
    { fluid: "fuel", litres: 3000 },
  ]);
});
