import { expect, test } from "bun:test";
import { accept, takesKind } from "../../../src/server/belts/beltIo";
import { GravitySystem } from "../../../src/server/gravity/GravitySystem";
import { wantsPower } from "../../../src/server/machines/consumers";
import type { StructureState } from "../../../src/shared/data/structures";
import { COUPLER } from "../../../src/shared/gravity/fields";
import { ANCHOR } from "../../../src/shared/gravity/levitation";
import type { BeltState } from "../../../src/shared/net/protocol";
import { drawOf } from "../../../src/shared/overclock/overclock";
import { flowSpeed } from "../../../src/shared/rules/belts";
import { buildRig } from "../../support/buildRig";

/** A rig with the gravity system over its machines, decks and belts (as Frontier wires it in a room). */
function rig(decks: StructureState[] = []) {
  const r = buildRig({ grav_conduit: 40, belt: 10 });
  const published: BeltState[] = [];
  const gravity = new GravitySystem(
    () => r.build.machines,
    () => decks,
    () => ({ all: r.build.belts.all.values(), publish: (b) => published.push(b) }),
  );
  const add = (type: "grav_coupler" | "grav_anchor" | "storage", x: number, z = 0) =>
    r.build.machines.add(type, x, z, 0, 0, null);
  return { ...r, gravity, add, published };
}

test("a sending coupler pairs with the nearest receiver on its channel within 120 m and throws its cargo there", () => {
  const { gravity, add, p } = rig();
  const [from, near, far] = [add("grav_coupler", 0), add("grav_coupler", 60), add("grav_coupler", 90)];
  const set = (id: number, more: object) => gravity.handle(p, { t: "gravity_set", id, ...more });
  expect([from.droneMode, from.channel, from.partner]).toEqual(["send", 1, null]);
  gravity.tick(1);
  expect([from.partner, wantsPower(from)]).toEqual([null, false]); // nobody receives: it asks for no power
  for (const m of [near, far]) {
    p.state.x = m.x;
    set(m.id, { mode: "receive" });
  }
  p.state.x = 0;
  expect([near.droneMode, far.droneMode]).toEqual(["receive", "receive"]);
  // A sender takes anything a belt brings; a receiver only gives.
  expect([accept(from, "coal"), accept(from, "ferrite_ingot"), takesKind(near, "coal")]).toEqual([true, true, false]);
  from.items = { coal: 30, ferrite_ingot: 6 };
  gravity.tick(0.05);
  expect([from.partner, from.span, wantsPower(from)]).toEqual([near.id, 0.5, true]);
  expect(near.stored).toBe(0); // no power budget yet: nothing moves
  from.progress = 1; // one second at full power
  gravity.tick(0.05);
  expect([near.items, near.stored, from.items.coal]).toEqual([{ coal: COUPLER.RATE }, COUPLER.RATE, 30 - COUPLER.RATE]);
  expect(from.progress).toBeCloseTo(0);
  from.progress = 0.5; // a starved network moves half
  gravity.tick(0.05);
  expect(near.stored).toBe(COUPLER.RATE * 1.5);
  // Another channel, out of reach or a full receiver: nothing is thrown.
  set(from.id, { channel: 3 });
  gravity.tick(0.05);
  expect([from.channel, from.partner]).toEqual([3, null]);
  set(from.id, { channel: 99 });
  set(from.id, { channel: 0 });
  expect(from.channel).toBe(3);
  set(from.id, { mode: "receive" });
  expect(from.droneMode).toBe("send"); // with cargo inside it will not turn around
  p.state.x = 500;
  set(from.id, { channel: 1 });
  expect(from.channel).toBe(3); // out of the player's reach
  near.channel = 5;
  far.channel = 3;
  gravity.tick(0.05);
  expect([from.partner, from.span]).toEqual([far.id, 0.75]);
  far.x = COUPLER.RANGE + 1;
  gravity.tick(0.05);
  expect(from.partner).toBeNull();
});

test("a coupler's draw grows with the distance to its partner, so long hauls stay a job for trains and drones", () => {
  const { gravity, add } = rig();
  const from = add("grav_coupler", 0);
  const to = add("grav_coupler", 12);
  to.droneMode = "receive";
  const draws: number[] = [];
  for (const x of [12, 60, 120]) {
    to.x = x;
    gravity.tick(0.05);
    draws.push(drawOf(from));
  }
  expect(draws[0]).toBeLessThan(draws[1]!);
  expect(draws[1]).toBeLessThan(draws[2]!);
  expect(draws[2]).toBe(drawOf({ ...from, span: 1 }));
  expect(draws[0]! / draws[2]!).toBeCloseTo(0.25 + 0.75 * 0.1, 2);
});

test("an anchor's load is the decks it holds plus the conduit metres it drives, and its draw follows", () => {
  const decks = Array.from(
    { length: 12 },
    (_, i): StructureState => ({
      ...{ id: i + 1, type: "grav_foundation", x: (i % 4) * 8, y: 20, z: Math.floor(i / 4) * 8, rot: 0 },
    }),
  );
  const { build, gravity, add, p, published } = rig(decks);
  const anchor = add("grav_anchor", 0, -6);
  const [a, b] = [add("storage", 10, -20), add("storage", 26, -20)];
  build.handle(p, { t: "belt", a: a.id, aPort: 1, b: b.id, bPort: 0, tier: 3 });
  const belt = [...build.belts.all.values()][0]!;
  expect(belt.tier).toBe(3);
  gravity.tick(1);
  // No power: nothing is held, and the conduit carries at belt speed.
  expect([anchor.span ?? 0, belt.slow, flowSpeed(belt)]).toEqual([0, true, 1.5]);
  expect(published).toEqual([belt]);
  const idle = drawOf(anchor);
  anchor.working = true;
  gravity.tick(1);
  const load = 12 / ANCHOR.PIECES + belt.length / ANCHOR.CONDUIT_M;
  expect(anchor.span).toBeCloseTo(Math.round(load * 20) / 20);
  expect([belt.slow, flowSpeed(belt), published.length]).toEqual([undefined, 6, 2]);
  expect(drawOf(anchor)).toBeGreaterThan(idle);
  expect(drawOf(anchor)).toBeLessThan(drawOf({ ...anchor, span: 1 }));
  gravity.tick(1);
  expect(published.length).toBe(2); // nothing changed: nothing is sent again
  // A conduit with no anchor in reach of either end stays slow whatever the anchor does.
  const [c, d] = [add("storage", 200, 0), add("storage", 216, 0)];
  p.state.x = 208;
  build.handle(p, { t: "belt", a: c.id, aPort: 1, b: d.id, bPort: 0, tier: 3 });
  const lone = [...build.belts.all.values()][1]!;
  gravity.tick(1);
  expect([lone.slow, belt.slow]).toEqual([true, undefined]);
  anchor.working = false;
  gravity.tick(1);
  expect([belt.slow, anchor.span]).toEqual([true, 0]); // the emergency: it keeps moving, slowly
});
