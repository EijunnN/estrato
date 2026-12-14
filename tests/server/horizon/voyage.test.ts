import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { TRIP, tripCost, UMBRA_COST, YARD } from "../../../src/shared/horizon/deep";
import { windowAt } from "../../../src/shared/horizon/sim";
import { testKey } from "../../support/roomHarness";
import { horizonRig } from "./rig";

/** A rig with the route found and the yard's and ship's bills in the orbital stock. */
function ready(name: string, db: RoomStore | null = null) {
  const a = horizonRig(name, db);
  a.begin();
  a.deep.state.route = true;
  const stock = a.orbit.state.stock;
  for (const bill of [...YARD.map((y) => y.cost), UMBRA_COST])
    for (const [k, n] of Object.entries(bill)) stock[k as "coal"] = (stock[k as "coal"] ?? 0) + (n ?? 0);
  return { ...a, stock };
}

test("the yard is built in three paid stages, then Umbra; only who boards travels, and a restart mid-leg changes nothing", () => {
  const db = new RoomStore(":memory:");
  const a = ready("umbra", db);
  const [ada, leo, max] = [a.crew("Ada"), a.crew("Leo"), a.crew("Max")];
  const h = a.deep.state;
  a.cmd(ada, "umbra");
  expect(ada.last("built")?.reason).toBe("Termina antes el astillero");
  h.route = false;
  a.cmd(ada, "yard");
  expect([h.yard, ada.last("built")?.reason]).toEqual([0, expect.stringContaining("órbita de trabajo")]);
  h.route = true;
  for (let i = 0; i < 4; i++) a.cmd(i % 2 ? leo : ada, "yard");
  expect([h.yard, leo.last("built")?.reason]).toEqual([3, "El astillero está completo"]);
  expect(a.stock.orbital_alloy).toBe(UMBRA_COST.orbital_alloy!);
  a.cmd(ada, "umbra");
  a.cmd(leo, "umbra");
  expect([h.umbra?.at, leo.last("built")?.reason]).toEqual(["yard", "Umbra ya existe"]);
  expect(Object.values(a.stock).every((n) => n === 0)).toBeTrue(); // every bill paid exactly once
  Object.assign(a.stock, { antimatter: 7, coolant: 20, steel_beam: 500 });
  a.cmd(ada, "tank");
  expect([h.umbra!.fuel, h.umbra!.coolant, a.stock.antimatter, a.stock.coolant]).toEqual([7, 12, 0, 8]);
  a.cmd(ada, "load", { item: "steel_beam", index: 999 });
  a.cmd(ada, "load", { item: "steel_beam", index: 50 });
  expect([h.umbra!.hold.steel_beam, a.stock.steel_beam, ada.last("built")?.reason]).toEqual([
    400,
    100,
    expect.stringContaining("sin espacio"),
  ]);
  a.cmd(ada, "depart");
  expect(ada.last("built")?.reason).toBe("Embarca antes de zarpar");
  a.cmd(ada, "board");
  a.cmd(leo, "board");
  const cost = tripCost(windowAt(a.room.seed, h.clock).open);
  a.cmd(leo, "depart");
  expect([h.umbra!.left, h.umbra!.fuel, h.umbra!.coolant]).toEqual([TRIP.S, 7 - cost.fuel, 12 - cost.coolant]);
  a.cmd(leo, "leave");
  a.cmd(max, "board");
  expect([leo.last("built")?.reason, max.last("built")?.reason]).toEqual([
    "Umbra está en tránsito",
    "Umbra está en tránsito",
  ]);
  a.run(20);
  a.room.save();
  a.room.dispose();
  const b = horizonRig("umbra", db);
  const u = b.deep.state.umbra!;
  expect([u.at, u.left, u.hold.steel_beam]).toEqual(["yard", TRIP.S - 20, 400]);
  expect(["Ada", "Leo", "Max"].map((n) => b.orbit.crew.get(testKey(n))?.zone)).toEqual(["umbra", "umbra", "station"]);
  const ada2 = b.join("Ada");
  b.run(TRIP.S - 20);
  expect([u.at, u.left, b.deep.state.ledger.trips]).toEqual(["deep", 0, 1]);
  expect(ada2.last("voyagers")?.crew.map((m) => [m.name, m.zone])).toEqual([["Ada", "umbra"]]); // Leo is offline, still aboard
  expect(ada2.last("welcome")?.orbit?.crew).toEqual([]); // the station no longer counts her
  b.cmd(ada2, "leave");
  b.cmd(ada2, "load", { item: "steel_beam", down: true, index: 400 });
  expect([b.orbit.crew.get(testKey("Ada"))?.zone, b.deep.state.store.steel_beam, u.hold.steel_beam]).toEqual([
    "deep",
    400,
    0,
  ]);
  b.room.dispose();
  db.close();
});

test("out of fuel at the base the ship is towed home, an empty ship can be called, and anyone can always evacuate", () => {
  const a = ready("remolque");
  const [ada, leo] = [a.crew("Ada"), a.crew("Leo")];
  const h = a.deep.state;
  for (let i = 0; i < 3; i++) a.cmd(ada, "yard");
  a.cmd(ada, "umbra");
  const u = h.umbra!;
  a.cmd(ada, "board");
  a.cmd(ada, "depart");
  expect(ada.last("built")?.reason).toContain("cápsulas de antimateria"); // no fuel: it does not leave the yard
  Object.assign(u, { fuel: 3, coolant: 3 });
  a.cmd(ada, "depart");
  a.run(TRIP.S);
  a.cmd(ada, "leave");
  a.cmd(leo, "recall"); // from the station: the empty ship comes back on what fuel is left, or is towed
  expect([u.left > 0, u.tow === true || u.fuel >= 0]).toEqual([true, true]);
  a.run(TRIP.S * TRIP.TOW);
  expect([u.at, u.left]).toEqual(["yard", 0]);
  a.cmd(ada, "recall");
  expect(ada.last("built")?.reason).toContain("antimateria"); // nothing to fly out on: she is not stranded though
  a.cmd(ada, "evac");
  expect([a.orbit.crew.get(testKey("Ada"))?.zone, h.ledger.rescues]).toEqual(["station", 1]);
  Object.assign(u, { fuel: 0, coolant: 0, at: "deep" });
  a.orbit.crew.get(testKey("Leo"))!.zone = "deep";
  a.cmd(leo, "board");
  a.cmd(leo, "depart");
  expect([u.tow, u.total, u.fuel]).toEqual([true, TRIP.S * TRIP.TOW, 0]);
  a.run(TRIP.S * TRIP.TOW);
  a.cmd(leo, "leave");
  expect([u.at, u.tow, a.orbit.crew.get(testKey("Leo"))?.zone]).toEqual(["yard", undefined, "station"]);
  a.room.dispose();
});
