import { expect, test } from "bun:test";
import type { Input } from "../../../src/client/core/Input";
import { flight, LIFT, surroundings } from "../../../src/client/gravity/suit/flight";
import { HOVERPACK } from "../../../src/client/gravity/suit/Hoverpack";
import { Jetpack } from "../../../src/client/player/Jetpack";
import { PlayerController } from "../../../src/client/player/PlayerController";
import { blankMachine } from "../../../src/server/machines/consumers";
import { PLAYER } from "../../../src/shared/data/constants";
import type { MachineType } from "../../../src/shared/data/machines";
import type { MachineState } from "../../../src/shared/net/protocol";

const machine = (type: MachineType, x: number, more: Partial<MachineState> = {}) =>
  Object.assign(blankMachine({ type, id: x, x, z: 0, rot: 0, hue: 0, node: null }), more);

/** A player over flat ground at height 0 with nothing around, the keys in `held` down. */
function rig(machines: MachineState[], back: string | null = null) {
  const held = new Set<string>();
  const tapped = new Set<string>();
  const input = { down: (a: string) => held.has(a), pressedFixed: (a: string) => tapped.has(a) } as unknown as Input;
  const ground = {
    height: () => 0,
    normal: (_x: number, _z: number, n: { x: number; y: number; z: number }) => Object.assign(n, { x: 0, y: 1, z: 0 }),
  };
  const colliders = { query: () => {} };
  const events = { onJump() {}, onLand() {}, onStep() {} };
  const p = new PlayerController(ground as never, colliders as never, events);
  const jetpack = new Jetpack();
  jetpack.wear(back);
  p.boost = flight(
    jetpack,
    () => machines,
    () => 0,
  );
  const run = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
      p.fixed(1 / 60, input);
      tapped.clear();
    }
  };
  return { p, held, tapped, jetpack, run };
}
const fallFrom = (g: ReturnType<typeof rig>, y: number) => {
  g.p.pos.set(0, y, 0);
  g.p.vel.set(0, 0, 0);
  g.p.grounded = false;
  let t = 0;
  while (!g.p.grounded && t < 60) {
    g.run(1 / 60);
    t += 1 / 60;
  }
  return t;
};

test("a working field changes how the player falls and jumps, only inside its radius", () => {
  const field = machine("gravity_field", 0, { field: 2, reach: 12, working: true });
  expect(surroundings([field], 5, 0).gravity).toBe(0.08);
  expect(surroundings([field], 13, 0).gravity).toBe(1);
  const normal = fallFrom(rig([]), 10);
  expect(normal).toBeCloseTo(Math.sqrt(20 / PLAYER.GRAVITY), 1);
  const light = fallFrom(rig([field]), 10);
  expect(light / normal).toBeCloseTo(Math.sqrt(1 / 0.08), 0); // the same drop takes ~3.5 times as long
  field.working = false; // the network failed: weight is back
  expect(fallFrom(rig([field]), 10)).toBeCloseTo(normal, 5);
  field.working = true;
  const g = rig([Object.assign(field, { field: 1 })]);
  g.run(0.2);
  g.tapped.add("jump");
  g.run(0.05);
  let top = 0;
  for (let i = 0; i < 400 && !(g.p.grounded && i > 5); i++) {
    g.run(1 / 60);
    top = Math.max(top, g.p.pos.y);
  }
  expect(top).toBeCloseTo(PLAYER.JUMP_VELOCITY ** 2 / (2 * PLAYER.GRAVITY * 0.38), 0); // 2.6 times as high
});

test("the harness holds a position in the air while a powered machine is in reach", () => {
  const pole = machine("pole", 10, { powered: true });
  const g = rig([pole], "hoverpack");
  g.p.pos.set(0, 12, 0);
  g.run(0.3);
  expect(g.jetpack.hover.on).toBeFalse(); // falling until SPACE engages it
  g.tapped.add("jump");
  g.run(1.5);
  const held = g.p.pos.y;
  g.run(20);
  expect([g.jetpack.hover.on, g.jetpack.hover.linked, g.jetpack.hover.reserve]).toEqual([true, true, 1]);
  expect(g.p.pos.y).toBeCloseTo(held, 3); // twenty seconds later, exactly there
  g.held.add("jump");
  g.run(2);
  expect(g.p.pos.y - held).toBeCloseTo(HOVERPACK.RISE * 2, 0);
  g.held.clear();
  g.held.add("crouch");
  g.run(60);
  expect([g.p.grounded, g.jetpack.hover.on, g.p.pos.y]).toEqual([true, false, 0]); // C sets down and lets go
});

test("away from a network the harness lands on its reserve instead of dropping the player", () => {
  const far = machine("pole", HOVERPACK.LINK + 5, { powered: true });
  const dead = machine("pole", 5, { powered: false });
  const g = rig([far, dead], "hoverpack");
  g.p.pos.set(0, 30, 0);
  g.run(0.3);
  g.tapped.add("jump");
  g.run(HOVERPACK.RESERVE - 1);
  expect([g.jetpack.hover.linked, g.jetpack.hover.on, g.p.grounded]).toEqual([false, true, false]);
  expect(g.jetpack.hover.reserve).toBeGreaterThan(0);
  let worst = 0;
  for (let i = 0; i < 3000 && !g.p.grounded; i++) {
    g.run(1 / 60);
    worst = Math.min(worst, g.p.vel.y);
  }
  expect(g.p.grounded).toBeTrue();
  expect(worst).toBeGreaterThanOrEqual(-HOVERPACK.LAND - 0.01); // never faster than a soft landing
  const j = rig([far], "jetpack"); // the J-4 is still what flies out here
  j.p.pos.set(0, 5, 0);
  j.held.add("jump");
  j.run(0.5);
  expect([j.jetpack.thrusting, j.jetpack.hover.on]).toEqual([true, false]);
});

test("a working gravity lift carries the player up its column and holds them at any height", () => {
  const lift = machine("grav_lift", 0, { working: true });
  const g = rig([lift]);
  g.run(0.2);
  expect(g.p.grounded).toBeTrue(); // standing on the pad: nothing happens until they jump
  g.tapped.add("jump");
  g.held.add("jump");
  g.run(3);
  expect(g.p.pos.y).toBeGreaterThan(LIFT.SPEED * 2);
  g.held.clear();
  g.run(0.5);
  const y = g.p.pos.y;
  g.run(5);
  expect(g.p.pos.y).toBeCloseTo(y, 3);
  g.held.add("jump");
  g.run(20);
  expect(g.p.pos.y).toBeLessThan(LIFT.HEIGHT + 4); // the column ends: no riding it into orbit
  lift.working = false;
  g.held.clear();
  g.run(0.2);
  expect(g.p.vel.y).toBeLessThan(0); // unpowered, it is just a pad
});
