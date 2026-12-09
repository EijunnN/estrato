import { expect, test } from "bun:test";
import type { Inventory } from "../../../src/shared/net/protocol";
import { trainRig } from "../../support/trainRig";

const sum = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** A loading station A and an unloading station B, 60 m apart through one pillar, a train deployed at A. */
function pair(aItems: Inventory, bItems: Inventory = {}, inventory: Inventory = { train: 1 }) {
  const r = trainRig(inventory);
  const a = r.station(0, 0, 0, { items: { ...aItems } });
  const b = r.station(0, 60, 0, { trainMode: "unload", items: { ...bItems } });
  const pillar = r.pillar(0, 30);
  const rails = [r.join(a, pillar), r.join(pillar, b)];
  r.say({ t: "train", id: a.id, op: "deploy" });
  const train = r.trains()[0];
  if (!train) throw new Error("no train");
  return { ...r, a, b, pillar, rails, train };
}

test("a full unloading station takes what fits; the rest rides back to the loading station, nothing lost", () => {
  const r = pair({ steel_beam: 300 }, { coal: 500 });
  r.until(() => r.train.at === r.b.id);
  r.until(() => r.train.leg !== null);
  expect([sum(r.b.items), sum(r.train.cargo), r.train.leg?.route.to]).toEqual([600, 200, r.a.id]);
  r.until(() => r.train.at === r.a.id);
  r.run(10);
  // Every unloading station is full: it stays, and says so.
  expect([r.train.status, sum(r.train.cargo), sum(r.a.items) + sum(r.b.items) + sum(r.train.cargo)]).toEqual([
    "dest_full",
    200,
    800,
  ]);
});

test("a station switched while the train runs to it: the train goes on, then finds a valid one safely", () => {
  const r = pair({ titanium_ingot: 120 });
  r.until(() => r.train.leg !== null);
  r.say({ t: "train", id: r.b.id, op: "mode", mode: "load" }); // B stops unloading mid-trip
  r.until(() => r.train.at === r.b.id);
  r.run(6);
  expect([r.train.status, sum(r.train.cargo), sum(r.b.items)]).toEqual(["no_route", 120, 0]);
  r.say({ t: "train", id: r.a.id, op: "mode", mode: "unload" }); // now A takes it
  r.until(() => r.train.at === r.a.id && r.train.status !== "moving");
  r.run(8);
  expect([sum(r.a.items), sum(r.train.cargo)]).toEqual([120, 0]);
});

test("another line's station is passed by; changing a station's line moves its trains to that line", () => {
  const r = pair({ coal: 40 });
  r.say({ t: "train", id: r.b.id, op: "line", line: 3 });
  r.run(8);
  expect([r.b.trainLine, r.train.status, r.train.at]).toEqual([3, "no_route", r.a.id]);
  r.say({ t: "train", id: r.a.id, op: "line", line: 3 });
  r.until(() => r.train.at === r.b.id);
  expect(r.train.line).toBe(3);
});

test("no dismantling or unlaying under a train; a station keeps its assigned train until it is taken back", () => {
  const r = pair({ coal: 300 }, {}, { train: 1 });
  r.until(() => r.train.leg !== null);
  r.p.state.x = 3;
  r.p.state.z = 30;
  r.build.handle(r.p, { t: "unrail", rail: r.rails[0]?.id ?? -1 });
  expect(r.sent.at(-1)).toEqual({ t: "railed", ok: false, reason: "Un tren circula por esta vía" });
  r.p.state.x = 5;
  r.p.state.z = 0;
  r.build.handle(r.p, { t: "machine", id: r.a.id, op: "dismantle" });
  expect(r.sent.at(-1)).toEqual({ t: "built", ok: false, reason: "Tiene un tren asignado: retíralo antes" });
  expect(r.build.railway.rails.all.size).toBe(2);
});

test("taking a train back returns it with all its cargo, or nothing at all when it does not fit", () => {
  const r = pair({ ferrite_ingot: 300 }, {}, { train: 1 });
  r.until(() => sum(r.train.cargo) === 300);
  r.p.inventory = { ferrite_ingot: 800 }; // only 199 more ingots fit (999 at most)
  r.say({ t: "train", id: r.a.id, op: "retire" });
  expect([r.trains().length, (r.sent.at(-1) as { reason?: string }).reason]).toEqual([
    1,
    "Inventario lleno: no cabe el tren con su carga",
  ]);
  expect([r.p.inventory, r.trains()[0]?.cargo]).toEqual([{ ferrite_ingot: 800 }, { ferrite_ingot: 300 }]);
  r.p.inventory = {};
  r.say({ t: "train", id: r.a.id, op: "retire" });
  expect([r.trains().length, r.p.inventory.train, r.p.inventory.ferrite_ingot]).toEqual([0, 1, 300]);
  expect(r.sent.some((m) => m.t === "untrain")).toBe(true);
  r.p.inventory = {};
  r.say({ t: "train", id: r.a.id, op: "deploy" });
  expect((r.sent.at(-1) as { reason?: string }).reason).toBe("No llevas ningún tren eléctrico");
  // With no train left, the station can go: its rail comes back with it (the pillar stays: it still has a rail).
  r.p.state.x = 5;
  r.build.handle(r.p, { t: "machine", id: r.a.id, op: "dismantle" });
  expect([r.build.machines.all.has(r.a.id), r.p.inventory.train_station, r.p.inventory.rail]).toEqual([
    false,
    1,
    r.rails[0]?.cost,
  ]);
  expect([...r.build.railway.rails.all.keys()]).toEqual([r.rails[1]?.id]);
});
