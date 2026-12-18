import { expect, test } from "bun:test";
import type { Input } from "../../../src/client/core/Input";
import { machineColliders } from "../../../src/client/machines/footprint";
import { PlayerController } from "../../../src/client/player/PlayerController";
import { Colliders } from "../../../src/client/world/physics/Colliders";
import type { Ground } from "../../../src/client/world/streaming/Ground";
import { blankMachine } from "../../../src/server/machines/consumers";
import { WORLD } from "../../../src/shared/data/constants";

const sea = WORLD.SEA_LEVEL;
const deck = sea + 0.7;
function setup(rot = 0, depth = 0.6, type: "pump" | "hydro" = "pump") {
  const ground = {
    height: () => sea - depth,
    normal: (_x: number, _z: number, n: { y: number }) => {
      n.y = 1;
    },
  };
  const near = new Colliders();
  const pump = blankMachine({ id: 3, type, x: 14, z: -8, rot, hue: 0, node: null });
  for (const c of machineColliders(pump, sea)) near.add(c, "machine:3");
  const player = new PlayerController(ground as unknown as Ground, near, { onStep() {}, onLand() {}, onJump() {} });
  const cos = Math.cos(rot),
    sin = Math.sin(rot);
  function start(x: number, z: number, y = sea - depth) {
    player.spawn(pump.x + x * cos + z * sin, pump.z - x * sin + z * cos, rot, y);
  }
  function move(action: string, steps: number, jump = false) {
    const input = { down: (k: string) => k === action, pressedFixed: () => jump } as unknown as Input;
    for (let i = 0; i < steps; i++) {
      player.fixed(1 / 60, input);
      jump = false;
    }
    const dx = player.pos.x - pump.x,
      dz = player.pos.z - pump.z;
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos, y: player.pos.y };
  }
  return { start, move, near, player };
}

test("walk aboard from either open end, pass the motor and step off, including rotated pumps", () => {
  for (const rot of [0, Math.PI / 4, Math.PI / 2, Math.PI]) {
    for (const side of [-1, 1]) {
      const { start, move, player } = setup(rot);
      start(1.16, side * 3);
      const action = side === 1 ? "forward" : "back";
      const on = move(action, 60);
      expect(on.y).toBeCloseTo(deck);
      expect(Math.abs(on.z)).toBeLessThan(1.3);
      expect(player.grounded).toBe(true);
      expect(move(action, 65).y).toBeLessThan(sea);
    }
  }
});

test("deeper water needs a jump to reach the deck and the rear walkway is clear", () => {
  const { start, move } = setup(0.3, 1.3);
  start(1.16, 3);
  expect(move("forward", 35).y).toBeCloseTo(sea - 1.3);
  expect(move("forward", 52, true).y).toBeCloseTo(deck);
  const rear = setup(Math.PI / 4);
  rear.start(1.12, -1.7, deck);
  const across = rear.move("left", 32);
  expect(across.y).toBeCloseTo(deck);
  expect(across.x).toBeLessThan(-1);
});

test("rails, console, outlet and motor block movement only at their actual positions", () => {
  for (const [x, z, key, axis, limit] of [
    [1.1, 0, "right", "x", 1.34],
    [1.1, -0.45, "left", "x", 1],
    [-1, 1.7, "forward", "z", 1.37],
    [1.1, 1.6, "left", "x", 0.53],
  ] as const) {
    const { start, move } = setup();
    start(x, z, deck);
    const p = move(key, 30);
    expect(p[axis]).toBeCloseTo(limit, 4);
    expect(p.y).toBeCloseTo(deck);
  }
});

test("jump over the outlet, land on deck, then remove all pump contacts on dismantle", () => {
  const { start, move, near } = setup();
  start(0.93, 1.72, deck);
  move("", 2);
  move("left", 5);
  move("left", 18, true);
  const landed = move("", 40);
  expect(landed.x).toBeLessThan(-0.6);
  expect(landed.y).toBeCloseTo(deck);
  near.removeOwner("machine:3");
  expect(move("", 40).y).toBeLessThan(sea);
});

test("tidal station stairs lead to the terminal on both rotated hulls", () => {
  for (const rot of [0, Math.PI / 4, Math.PI / 2]) {
    for (const sign of [-1, 1]) {
      const { start, move } = setup(rot, 1.3, "hydro");
      start(0, sign * 5.95);
      const on = move(sign === 1 ? "forward" : "back", 95);
      expect(on.y).toBeCloseTo(deck);
      expect(Math.abs(on.z)).toBeLessThan(4.4);
      expect(Math.abs(on.z)).toBeGreaterThan(3.2);
    }
  }
});

test("the console leaves a continuous walkway between the ladder and both service bays", () => {
  const { start, move } = setup(Math.PI / 4, 1.3, "hydro");
  start(-2, 3.87, deck);
  const next = move("right", 50);
  expect(next.x).toBeGreaterThan(1.7);
  expect(next.y).toBeCloseTo(deck);
});
