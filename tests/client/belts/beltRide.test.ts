import { expect, test } from "bun:test";
import type { Input } from "../../../src/client/core/Input";
import { BELT_RIDE, beltUnder, type RideBelt } from "../../../src/client/player/beltRide";
import { PlayerController } from "../../../src/client/player/PlayerController";
import { Colliders, type CylinderCollider } from "../../../src/client/world/physics/Colliders";
import type { Ground } from "../../../src/client/world/streaming/Ground";
import { PLAYER } from "../../../src/shared/data/constants";
import type { BeltTier } from "../../../src/shared/data/ports";
import type { BeltPath } from "../../../src/shared/rules/beltCurve";

type P = { x: number; y: number; z: number };

/** A belt through these points (tangents from the neighbours, as the real curves have them). */
function pathOf(points: P[]): BeltPath {
  const tangents = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l };
  });
  const dist = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    dist.push(dist[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  return { points, tangents, dist, length: dist.at(-1)!, slope: 0 };
}
/** Points every 0.25 m from `a` to `b` (without `b`). */
const line = (a: P, b: P) => {
  const n = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
  return Array.from({ length: n }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / n,
    y: a.y + ((b.y - a.y) * i) / n,
    z: a.z + ((b.z - a.z) * i) / n,
  }));
};
const straight = (y: number, x0 = 0, x1 = 12) =>
  pathOf([...line({ x: x0, y, z: 0 }, { x: x1, y, z: 0 }), { x: x1, y, z: 0 }]);

/** A player on flat ground at y 0 riding `belts` (and walled by `walls`) for `seconds`, standing still. */
function ride(belts: RideBelt[], from: P, seconds: number, walls: CylinderCollider[] = []) {
  const ground = { height: () => 0, normal: (_x: number, _z: number, n: P) => Object.assign(n, { x: 0, y: 1, z: 0 }) };
  const colliders = new Colliders();
  for (const w of walls) colliders.add(w);
  let steps = 0;
  const events = { onJump() {}, onLand() {}, onStep: () => steps++ };
  const p = new PlayerController(ground as unknown as Ground, colliders, events);
  p.belt = (x, y, z) => beltUnder(x, y, z, belts);
  p.pos.set(from.x, from.y, from.z);
  const input = { down: () => false, pressedFixed: () => false } as unknown as Input;
  const track: P[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    p.fixed(1 / 60, input);
    track.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z });
  }
  return { p, track, steps };
}

test("a Mk1 belt carries a standing player at 1.5 m/s and a Mk2 at 3 m/s, the way it runs, without footsteps", () => {
  for (const tier of [1, 2] as BeltTier[]) {
    const { p, steps, track } = ride([{ path: straight(0.6, 0, 40), tier }], { x: 1, y: 0.6, z: 0 }, 2);
    expect(track.at(-1)!.x - track.at(-61)!.x).toBeCloseTo(tier === 2 ? 3 : 1.5, 5); // a second's ride
    expect(p.pos.x - 1).toBeGreaterThan(tier === 2 ? 5.9 : 2.9);
    expect(p.pos.y).toBeCloseTo(0.6, 5);
    expect(p.pos.z).toBeCloseTo(0, 5);
    expect([p.grounded, p.ride.on, steps]).toEqual([true, true, 0]);
  }
});

test("the band holds the player up to ~0.58 m off its axis, not beyond, nor past its ends", () => {
  const belts = [{ path: straight(0.6) }];
  expect(beltUnder(5, 0.6, BELT_RIDE.HALF - 0.02, belts)?.top).toBeCloseTo(0.6, 5);
  expect(beltUnder(5, 0.6, BELT_RIDE.HALF + 0.05, belts)).toBeNull();
  expect(beltUnder(-0.2, 0.6, 0, belts)?.top).toBeCloseTo(0.6, 5); // a hair past its ends still carries
  expect(beltUnder(-0.5, 0.6, 0, belts)).toBeNull();
  expect(beltUnder(12.5, 0.6, 0, belts)).toBeNull();
  expect(beltUnder(5, 0.3, 0, belts)?.vx).toBeCloseTo(1.5, 5); // a low step up onto it
});

test("a curved belt and a 90° turn carry the player round without dropping them", () => {
  const R = 6;
  const arc = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * (Math.PI / 2);
    return { x: R * Math.sin(a), y: 0.6, z: R - R * Math.cos(a) }; // leaves +X, ends heading +Z
  });
  const turn = pathOf([
    ...line({ x: 0, y: 0.6, z: 0 }, { x: 5, y: 0.6, z: 0 }),
    ...line({ x: 5, y: 0.6, z: 0 }, { x: 5, y: 0.6, z: 6 }),
    { x: 5, y: 0.6, z: 6 },
  ]);
  for (const path of [pathOf(arc), turn]) {
    const { track } = ride([{ path, tier: 2 }], { x: 0.2, y: 0.6, z: 0 }, 3);
    // Never dropped off the band, and by the end it heads +Z at belt speed.
    for (const q of track) expect([q.y, beltUnder(q.x, q.y, q.z, [{ path }]) !== null]).toEqual([0.6, true]);
    const [a, b] = [track.at(-11)!, track.at(-1)!];
    expect(b.z - a.z).toBeCloseTo(0.5, 2);
    expect(Math.abs(b.x - a.x)).toBeLessThan(0.1);
    expect(b.z).toBeGreaterThan(4);
  }
});

test("a belt stand in the way (its top a step over the band) does not stop the ride", () => {
  const stand: CylinderCollider = { x: 6, z: 0, radius: 0.45, bottom: 0, top: 1.3 };
  const { p, track } = ride([{ path: straight(0.9, 0, 12), tier: 2 }], { x: 1, y: 0.9, z: 0 }, 3, [stand]);
  expect(Math.max(...track.map((q) => q.y))).toBeCloseTo(1.3, 5); // up over it...
  expect(p.pos.x).toBeGreaterThan(8.5); // ...and carried on past it
  expect(p.pos.y).toBeCloseTo(0.9, 5);
});

test("two belts in a row through a belt stand carry the player across the stand onto the next one", () => {
  const stand: CylinderCollider = { x: 6, z: 0, radius: 0.45, bottom: 0, top: 1.3 };
  const belts = [
    { path: straight(0.9, 0, 5.75), tier: 2 as BeltTier },
    { path: straight(0.9, 6.25, 14), tier: 2 as BeltTier },
  ];
  const { p, track } = ride(belts, { x: 1, y: 0.9, z: 0 }, 3.5, [stand]);
  expect(Math.max(...track.map((q) => q.y))).toBeLessThan(1.31);
  expect(p.pos.x).toBeGreaterThan(9);
  expect(p.ride.on).toBe(true);
});

test("players walk freely under a raised belt, and on top of it it holds them", () => {
  const belts = [{ path: straight(4, -10, 10) }];
  const under = ride(belts, { x: 0, y: 0, z: 0 }, 1);
  expect([under.p.pos.x, under.p.pos.y, under.p.ride.on]).toEqual([0, 0, false]);
  const top = ride(belts, { x: -5, y: 4, z: 0 }, 1);
  expect(top.p.pos.y).toBeCloseTo(4, 5);
  expect(top.p.pos.x).toBeCloseTo(-3.5, 1);
});

test("a belt running into a machine stops the player at its wall, never inside it", () => {
  const machine: CylinderCollider = {
    ...{ x: 7.5, z: 0, radius: Math.hypot(1.5, 1.5), bottom: 0, top: 3 },
    box: { hx: 1.5, hz: 1.5, cos: 1, sin: 0 },
  };
  const { p, track } = ride([{ path: straight(0.9, 0, 6), tier: 2 }], { x: 1, y: 0.9, z: 0 }, 4, [machine]);
  for (const q of track) expect(q.x).toBeLessThanOrEqual(6 - PLAYER.RADIUS + 1e-6);
  expect(p.pos.x).toBeCloseTo(6 - PLAYER.RADIUS, 3);
  expect(p.ride.on).toBe(true);
});
