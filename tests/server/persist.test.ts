import { expect, test } from "bun:test";
import { BuildSystem } from "../../src/server/machines/BuildSystem";
import { MachineSim } from "../../src/server/machines/MachineSim";
import { RoomStore } from "../../src/server/persist/RoomStore";
import { DepositLedger } from "../../src/server/state/DepositLedger";
import { INVENTORY_CAP, Inventories } from "../../src/server/state/Inventories";
import type { ServerPlayer } from "../../src/server/state/players";
import type { ServerMsg } from "../../src/shared/net/protocol";
import { depositRadius, WorldGen } from "../../src/shared/world/worldgen";
import { createRoom } from "../support/roomHarness";

test("a room saved and opened again keeps its changes and each player's inventory", async () => {
  const store = new RoomStore(":memory:");
  const first = createRoom("guardada", store);
  const world = new WorldGen(first.room.seed);
  const ana = first.join("Ana");
  let pile = world.vegetationChunk(0, 0).branches[0];
  for (let i = 1; !pile; i++) pile = world.vegetationChunk(i, 0).branches[0];
  first.moveTo(ana, world, pile.x + 1, pile.z);
  first.send(ana, { t: "pickup", id: pile.id });
  const node = world.depositsNear(0, 0, 60)[0]!;
  first.moveTo(ana, world, node.x + depositRadius(node) + 0.5, node.z);
  await Bun.sleep(600);
  first.send(ana, { t: "mine", node: node.id });
  expect(ana.inventory()).toEqual({ branches: 3, ferrite_ore: 1 });
  first.leave(ana);
  first.room.save();
  first.room.dispose();

  const second = createRoom("guardada", store);
  const back = second.join("Ana");
  const w = back.last("welcome")!;
  expect(w.inventory).toEqual({ branches: 3, ferrite_ore: 1 });
  expect(w.taken).toContain(pile.id);
  expect(w.nodes).toContainEqual([node.id, 59]);
  expect(second.join("Beto").last("welcome")!.inventory).toEqual({});
  second.room.dispose();
  store.close();
});

test("machines and cables survive a save; new ids continue after the saved ones", () => {
  const sim = new MachineSim();
  const g = sim.add("generator", 0, 0, 0, 30, null);
  const e = sim.add("extractor", 8, 0, 0, 30, 4);
  sim.addCable(g.id, e.id, 2);
  g.fuel.logs = 3;
  const copy = new MachineSim();
  copy.load(JSON.parse(JSON.stringify(sim.save())));
  expect(copy.save()).toEqual(sim.save());
  expect(copy.add("pole", 4, 4, 0, 30, null).id).toBe(3);
  expect(copy.addCable(1, 3, 1).id).toBe(2);
});

/** A BuildSystem with recording deps and one player standing at the origin. */
function buildRig(inventory: ServerPlayer["inventory"]) {
  const sent: ServerMsg[] = [];
  const inv = new Inventories();
  const p = { info: { id: 1, name: "A", hue: 0 }, state: { x: 0, y: 0, z: 0 }, inventory } as ServerPlayer;
  const build = new BuildSystem({
    world: new WorldGen(5),
    now: () => 0,
    send: (_, m) => sent.push(m),
    broadcast: (m) => sent.push(m),
    give: (q, item, n) => inv.give(q, item, n),
    fits: (q, items) => inv.fits(q, items),
    syncInventory: () => {},
  });
  return { build, p, sent };
}

test("dismantling with a full inventory is refused instead of losing what the machine held", () => {
  const { build, p, sent } = buildRig({ ferrite_ore: INVENTORY_CAP - 5 });
  const ex = build.machines.add("extractor", 1, 0, 0, 30, null);
  ex.stored = 20;
  build.handle(p, { t: "machine", id: ex.id, op: "dismantle" });
  expect(build.machines.all.has(ex.id)).toBe(true);
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false });
  p.inventory.ferrite_ore = 10;
  build.handle(p, { t: "machine", id: ex.id, op: "dismantle" });
  expect(build.machines.all.has(ex.id)).toBe(false);
  expect(p.inventory).toEqual({ ferrite_ore: 30, extractor: 1 });
});

test("item ids from the network are checked: prototype keys and unknown items do nothing", () => {
  const { build, p } = buildRig({ logs: 5 });
  const gen = build.machines.add("generator", 1, 0, 0, 30, null);
  for (const item of ["toString", "__proto__", "constructor", "nope", 7]) {
    expect(() => build.handle(p, { t: "build", item, x: 3, z: 3, rot: 0 } as never)).not.toThrow();
    expect(() => build.handle(p, { t: "machine", id: gen.id, op: "fuel", item } as never)).not.toThrow();
    expect(() => build.handle(p, { t: "ghost", item, x: 0, z: 0, rot: 0, ok: true } as never)).not.toThrow();
  }
  expect(build.machines.all.size).toBe(1);
  expect(gen.fuel).toEqual({});
});

test("a deposit is only remembered once it is really mined", () => {
  const world = new WorldGen(3);
  const ledger = new DepositLedger(world);
  const node = world.depositsNear(0, 0, 60)[0]!;
  const far = { state: { x: node.x + 50, y: node.y, z: node.z }, lastMineAt: -1e9 } as ServerPlayer;
  expect(ledger.strike(far, node.id, 0)).toMatchObject({ ok: false });
  expect(ledger.save()).toEqual([]);
});
