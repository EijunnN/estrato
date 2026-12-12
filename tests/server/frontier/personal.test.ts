import { expect, test } from "bun:test";
import { Frontier } from "../../../src/server/frontier/Frontier";
import { ROBOTS } from "../../../src/shared/robots/robots";
import { frontierRig } from "./rig";

/** A powered roboport with three bots and a storage of Mk2 belts and a little coal; Ana far outside its zone. */
function depot() {
  const rig = frontierRig();
  const tower = rig.add("roboport", 0, 0, { input: { constructor_bot: 3 } });
  rig.feed(tower);
  const store = rig.add("storage", 10, 10, { items: { belt2: 130, coal: 5 } });
  const ana = rig.join("Ana", 400, 400);
  const say = (msg: object) => rig.frontier.handle(ana, msg as never);
  const belts = () => (store.items.belt2 ?? 0) + (tower.items.belt2 ?? 0) + (ana.inventory.belt2 ?? 0);
  return { ...rig, tower, store, ana, say, belts };
}

test("personal logistics: on entering a roboport's zone bots bring what the player's requests lack", () => {
  const d = depot();
  d.say({ t: "robot_requests", list: [["belt2", 100], ["coal", 10], ["not_an_item", 5], ["logs", -1]] }); // biome-ignore format: rows
  d.run(4);
  expect(d.last("robot_requests")?.list).toEqual([["belt2", 100], ["coal", 10]]); // biome-ignore format: rows
  expect([d.ana.inventory.belt2, d.store.items.belt2, d.all("robot_fly").length]).toEqual([undefined, 130, 0]);
  d.goTo(d.ana, { x: 30, z: 0 });
  d.run(25);
  expect([d.ana.inventory.belt2, d.ana.inventory.coal, d.store.items.belt2, d.store.items.coal]).toEqual([
    100,
    5,
    30,
    undefined,
  ]);
  expect(d.all("robot_fly").every((m) => m.to === d.ana.info.id && m.tower === d.tower.id)).toBe(true);
  expect(d.all("robot_fly").length).toBe(Math.ceil(105 / ROBOTS.CARGO));
  const trips = d.all("robot_fly").length;
  d.run(5);
  expect([d.all("robot_fly").length, d.belts()]).toEqual([trips, 130]); // satisfied: no more trips
  d.ana.inventory.belt2 = 60; // they lay 40 belts: the bots top them up again
  d.run(8);
  expect([d.ana.inventory.belt2, d.store.items.belt2 ?? 0]).toEqual([90, 0]);
});

test("a player who leaves while a bot is on its way loses nothing: the cargo goes back to the storage", () => {
  const d = depot();
  d.say({ t: "robot_requests", list: [["belt2", 100]] });
  d.goTo(d.ana, { x: 60, z: 0 });
  d.run(1.8);
  expect([d.store.items.belt2, d.ana.inventory.belt2]).toEqual([90, undefined]); // 40 in the air
  expect(d.frontier.save().robots?.transit).toEqual([[d.tower.id, { belt2: 40 }]]);
  d.players.length = 0;
  d.run(6);
  expect([d.store.items.belt2, d.tower.items, d.belts()]).toEqual([130, {}, 130]);
});

test("a restart with cargo in the air lands it in the tower's buffer, to collect by hand; requests are kept", () => {
  const d = depot();
  d.say({ t: "robot_requests", list: [["belt2", 100]] });
  d.goTo(d.ana, { x: 60, z: 0 });
  d.run(1.8);
  const saved = structuredClone(d.frontier.save());
  const again = new Frontier(d.build, d.deps, () => false);
  again.load(saved);
  expect([d.tower.items.belt2, d.store.items.belt2, d.belts()]).toEqual([40, 90, 130]);
  expect(again.robots.personal.requests.get(d.ana.ownerKey)).toEqual([["belt2", 100]]);
  d.goTo(d.ana, d.tower);
  again.handle(d.ana, { t: "robot_bots", id: d.tower.id, op: "collect" } as never);
  expect([d.ana.inventory.belt2, d.tower.items]).toEqual([40, {}]);
  expect(Object.keys(saved.robots?.requests ?? {})).toEqual([d.ana.ownerKey]);
});

test("bots are loaded into a tower and taken out by hand; at most six requests, 500 of each", () => {
  const d = depot();
  d.ana.inventory = { constructor_bot: 6 };
  d.say({ t: "robot_bots", id: d.tower.id, op: "add" });
  expect(d.last("robot_result")).toMatchObject({ ok: false }); // too far
  d.goTo(d.ana, d.tower);
  for (let i = 0; i < 6; i++) d.say({ t: "robot_bots", id: d.tower.id, op: "add" });
  expect([d.tower.input.constructor_bot, d.ana.inventory.constructor_bot]).toEqual([8, 1]);
  expect(d.last("robot_result")?.reason).toContain("ya aloja 8");
  d.say({ t: "robot_bots", id: d.tower.id, op: "remove" });
  expect([d.tower.input.constructor_bot, d.ana.inventory.constructor_bot]).toEqual([7, 2]);
  const many = ["logs", "coal", "belt", "belt2", "pipe", "cable", "pole", "circuit"].map((i) => [i, 9999]);
  d.say({ t: "robot_requests", list: many });
  expect(d.frontier.robots.personal.requests.get(d.ana.ownerKey)).toEqual(
    many.slice(0, 6).map(([i]) => [i, 500]) as never,
  );
  d.say({ t: "robot_requests", list: [] });
  expect(d.frontier.save().robots?.requests).toEqual({});
});

test("bots take a batch down into the zone's storages: nothing goes to the player, nothing is lost", () => {
  const d = depot();
  const [a, b, lone] = [
    d.add("pole", 20, 0),
    d.add("pole", 26, 0),
    d.add("smelter", 20, 8, { input: { ferrite_ore: 9 } }),
  ];
  const cable = d.build.machines.addCable(a.id, b.id, 2);
  const targets = [a, b, lone].map((m) => ({ kind: "machine", id: m.id }));
  d.say({ t: "robot_dismantle", targets });
  expect(d.last("robot_result")?.reason).toContain("demasiado lejos"); // Ana is far away
  d.goTo(d.ana, { x: 22, z: 2 });
  d.run(0.3);
  d.say({ t: "robot_dismantle", targets: [...targets, { kind: "machine", id: d.tower.id }] });
  expect(d.last("robot_result")?.reason).toContain("la propia torre");
  d.say({ t: "robot_dismantle", targets });
  expect([d.last("robot_result")?.ok, d.frontier.robots.views()[0]?.mode]).toEqual([true, "dismantle"]);
  d.say({ t: "robot_dismantle", targets: [targets[0]] });
  expect(d.last("robot_result")?.reason).toContain("ya está en una obra");
  d.run(20);
  const all = d.build.machines;
  expect([all.all.has(a.id), all.all.has(b.id), all.all.has(lone.id), all.cables.has(cable.id)]).toEqual([
    false,
    false,
    false,
    false,
  ]);
  expect([d.store.items.pole, d.store.items.cable, d.store.items.smelter, d.store.items.ferrite_ore]).toEqual([
    2, 2, 1, 9,
  ]);
  expect([d.ana.inventory, d.frontier.robots.views(), d.all("robot_piece").every((m) => m.ok)]).toEqual([{}, [], true]);
});
