import { expect, test } from "bun:test";
import { Inventories } from "../../../src/server/state/Inventories";
import type { ServerPlayer } from "../../../src/server/state/players";
import { GearSystem } from "../../../src/server/survival/GearSystem";
import { HazardSystem } from "../../../src/server/survival/HazardSystem";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { emptyGear } from "../../../src/shared/net/survivalMsgs";
import { WorldGen } from "../../../src/shared/world/worldgen";

const world = new WorldGen(5);
const gas = world.toxic.anchor; // the heart of the guaranteed toxic pocket

/** A player standing at (x, z), and everything the systems send them. */
function rig(x: number, z: number, inventory: ServerPlayer["inventory"] = {}) {
  const sent: ServerMsg[] = [];
  const p = {
    info: { id: 1, name: "Ana", hue: 0 },
    state: { x, y: world.height(x, z), z, yaw: 0, pitch: 0, flags: 0 },
    joined: true,
    inventory,
    gear: emptyGear(),
    hp: 100,
  } as ServerPlayer;
  const send = (_: ServerPlayer, m: ServerMsg) => sent.push(m);
  const hazards = new HazardSystem(world, send);
  const gear = new GearSystem(new Inventories(), send);
  const run = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.05) hazards.tick([p], 0.05);
  };
  return { p, sent, hazards, gear, run };
}

test("clean air at the spawn: no harm, and lost health comes back at 8 HP/s", () => {
  const { p, sent, run } = rig(0, 0);
  p.hp = 50;
  run(2);
  expect(p.hp).toBeCloseTo(66, 0);
  expect(sent.at(-1)).toEqual({ t: "health", hp: 66, toxic: false, filtered: false });
});

test("in toxic air without a respirator health drains (16–22 HP/s); at 0 the player is revived at the spawn, inventory kept", () => {
  const { p, sent, run } = rig(gas.x, gas.z, { coal: 12, circuit: 3 });
  run(2);
  expect(p.hp).toBeLessThan(70);
  expect(p.hp).toBeGreaterThan(50);
  expect(sent.at(-1)).toMatchObject({ t: "health", toxic: true, filtered: false });
  run(4);
  const revive = sent.find((m) => m.t === "revive");
  expect(revive).toBeDefined();
  // The health sent in the same tick as the revive already reports the spawn's clean air.
  expect(sent[sent.findIndex((m) => m.t === "revive") + 1]).toEqual({
    t: "health",
    hp: 100,
    toxic: false,
    filtered: false,
  });
  expect(Math.hypot(p.state.x, p.state.z)).toBeLessThan(5);
  expect(p.hp).toBeGreaterThan(95);
  expect(p.inventory).toEqual({ coal: 12, circuit: 3 });
  // A stale position from the client, still in the gas, does not kill again right away.
  p.state = { ...p.state, x: gas.x, z: gas.z };
  run(1);
  expect(sent.filter((m) => m.t === "revive").length).toBe(1);
});

test("a respirator, equipped from the inventory, protects completely; unequipping gives it back", () => {
  const { p, sent, gear, run } = rig(gas.x, gas.z, { respirator: 1 });
  gear.handle(p, { t: "equip", item: "respirator" });
  expect([p.gear.face, p.inventory.respirator]).toEqual(["respirator", undefined]);
  expect(sent).toContainEqual({ t: "gear", gear: { face: "respirator", back: null, hands: null } });
  run(10);
  expect(p.hp).toBe(100);
  expect(sent.at(-1)).toEqual({ t: "health", hp: 100, toxic: true, filtered: true });
  gear.handle(p, { t: "unequip", slot: "face" });
  expect([p.gear.face, p.inventory.respirator]).toEqual([null, 1]);
  run(1);
  expect(p.hp).toBeLessThan(85);
});

test("only gear the player carries, and only in its own slot, can be equipped", () => {
  const { p, gear } = rig(0, 0, { coal: 5 });
  gear.handle(p, { t: "equip", item: "respirator" });
  gear.handle(p, { t: "equip", item: "coal" });
  expect([p.gear.face, p.inventory]).toEqual([null, { coal: 5 }]);
});
