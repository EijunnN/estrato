import { expect, test } from "bun:test";
import type { Inventory } from "../../../src/shared/net/protocol";
import { legDistance, legDuration, legSpeed, TRAIN } from "../../../src/shared/trains/motion";
import { trainRig } from "../../support/trainRig";

const sum = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** Two stations 100 m apart on a straight line through two pillars: A loads, B unloads onto a belt to a storage. */
function line(stock: Inventory) {
  const r = trainRig({ train: 1 });
  const a = r.station(0, 0, 0, { items: { ...stock } });
  const b = r.station(0, 100, 0, { trainMode: "unload" });
  const [p1, p2] = [r.pillar(0, 38), r.pillar(0, 66)];
  r.join(a, p1);
  r.join(p1, p2);
  r.join(p2, b);
  const store = r.build.machines.add("storage", 9, 102.2, 0, 0, null);
  r.build.belts.add({ from: b.id, fromPort: 1, to: store.id, toPort: 0 }, 2.4, 2);
  /** Every unit in the room: stations, storage, belts and the wagon. */
  const units = () =>
    [a, b, store].reduce((n, m) => n + sum(m.items), 0) +
    [...r.build.belts.all.values()].reduce((n, x) => n + x.items.length, 0) +
    r.trains().reduce((n, t) => n + sum(t.cargo), 0);
  return { ...r, a, b, store, units };
}

test("a shuttle: loads a full wagon, runs the line, unloads by belt into storage and comes back for the rest", () => {
  const r = line({ ferrite_ingot: 420 });
  r.say({ t: "train", id: r.a.id, op: "deploy" });
  expect(r.p.inventory.train).toBe(0);
  const [train] = r.trains();
  if (!train) throw new Error("no train");
  r.until(() => train.leg !== null);
  // Loaded to the brim (40 units/s), then off after the 3 s dwell.
  expect([sum(train.cargo), sum(r.a.items), train.leg?.route.to, train.leg?.lead]).toEqual([300, 120, r.b.id, true]);
  r.until(() => train.at === r.b.id);
  expect(train.leg).toBeNull();
  r.until(() => train.leg !== null);
  // All 300 unloaded at B (its belt already feeding the storage), and heading back pushed (the wagon first).
  expect([sum(train.cargo), train.leg?.route.to, train.leg?.lead]).toEqual([0, r.a.id, false]);
  expect(r.units()).toBe(420);
  r.until(() => train.at === r.a.id);
  r.until(() => sum(r.store.items) === 420, 900);
  expect([sum(r.store.items), sum(r.a.items), sum(train.cargo), r.units()]).toEqual([420, 0, 0, 420]);
  // With nothing left to take, it waits at A.
  expect([train.at, train.status]).toEqual([r.a.id, "idle"]);
});

test("a long trip speeds up to 26 m/s, no faster, and brakes to a stop at the station", () => {
  const r = trainRig({ train: 1 });
  const a = r.station(0, 0, 0, { items: { coal: 300 } });
  const b = r.station(0, 320, 0, { trainMode: "unload" });
  const stops = [a, ...[40, 80, 120, 160, 200, 240, 280].map((z) => r.pillar(0, z)), b];
  for (let i = 1; i < stops.length; i++) r.join(stops[i - 1] as typeof a, stops[i] as typeof a);
  r.say({ t: "train", id: a.id, op: "deploy" });
  const [train] = r.trains();
  r.until(() => !!train?.leg);
  const leg = train?.leg;
  if (!leg) throw new Error("it never left");
  const speeds: number[] = [];
  for (let t = 0; t <= legDuration(leg.length); t += 0.05) speeds.push(legSpeed(leg.length, t));
  expect(Math.max(...speeds)).toBeCloseTo(TRAIN.SPEED, 1);
  expect([speeds[0], legSpeed(leg.length, legDuration(leg.length))]).toEqual([0, 0]);
  expect(legDistance(leg.length, legDuration(leg.length))).toBe(leg.length);
  r.until(() => train?.at === b.id);
  expect([train?.leg, sum(train?.cargo ?? {}), train?.status]).toEqual([null, 300, "idle"]);
});

test("a station without power neither loads nor sends its train", () => {
  const r = line({ coal: 50 });
  r.build.machines.removeCable(r.build.machines.cablesOf(r.a.id)[0]?.id ?? -1);
  r.say({ t: "train", id: r.a.id, op: "deploy" });
  r.run(10);
  const [train] = r.trains();
  expect([train?.status, sum(train?.cargo ?? {}), train?.at, r.a.trainStatus]).toEqual([
    "no_power",
    0,
    r.a.id,
    "no_power",
  ]);
});
