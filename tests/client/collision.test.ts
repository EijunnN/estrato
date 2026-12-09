import { expect, test } from "bun:test";
import * as THREE from "three";
import { pushOutOfCylinders, standingTop, topAt } from "../../src/client/player/collision";
import type { CylinderCollider } from "../../src/client/world/physics/Colliders";
import { PLAYER } from "../../src/shared/data/constants";

/** A 4 × 2 m machine box at the origin, turned a quarter (its long side along Z). */
const yaw = Math.PI / 2;
const box: CylinderCollider = {
  x: 0,
  z: 0,
  radius: Math.hypot(2, 1),
  bottom: -1,
  top: 4,
  box: { hx: 2, hz: 1, cos: Math.cos(yaw), sin: Math.sin(yaw) },
};
const push = (x: number, z: number) => {
  const pos = new THREE.Vector3(x, 0, z);
  const vel = new THREE.Vector3(-x, 0, -z);
  pushOutOfCylinders([box], pos, vel, 1.8);
  return { pos, vel };
};

test("a player walking into a machine's corner or side stops at its wall, not inside", () => {
  // The corner (1, 2) was outside the old inner circle; now it pushes the player clear of it.
  const { pos } = push(1.1, 2.1);
  const corner = Math.hypot(pos.x - 1, pos.z - 2);
  expect(corner).toBeCloseTo(PLAYER.RADIUS, 5);
  // Along the long side: out to its wall plus the player's radius, sliding (no speed into the wall).
  const side = push(1.2, 0.3);
  expect(side.pos.x).toBeCloseTo(1 + PLAYER.RADIUS, 5);
  expect(side.pos.z).toBeCloseTo(0.3, 5);
  expect(side.vel.x).toBeCloseTo(0, 5);
});

test("a player already inside a machine leaves through the nearest side", () => {
  const { pos } = push(0.2, 1.7);
  expect(pos.z).toBeCloseTo(2 + PLAYER.RADIUS, 5);
  expect(pos.x).toBeCloseTo(0.2, 5);
});

/** Two 8 × 8 foundations side by side along X (tops at 1 m) and a ramp climbing from 1 m to 3 m beyond the second. */
const slab = (x: number): CylinderCollider => ({
  ...{ x, z: 0, radius: Math.hypot(4, 4), bottom: -3, top: 1, full: true },
  box: { hx: 4, hz: 4, cos: 1, sin: 0 },
});
const ramp: CylinderCollider = {
  ...{ x: 8, z: 8, radius: Math.hypot(4, 4), bottom: 0.5, top: 3, full: true, ramp: { low: 1, high: 3 } },
  box: { hx: 4, hz: 4, cos: 1, sin: 0 },
};
const floor = [slab(0), slab(8), ramp];

test("walking across the joint between two foundations never drops through, and a ramp lifts the player smoothly", () => {
  const pos = new THREE.Vector3(-2, 1, 0);
  for (let x = -2; x <= 10; x += 0.05) {
    pos.set(x, 1, 0);
    expect(standingTop(floor, pos)).toBe(1); // no seam at x = 4 (both slabs end there)
  }
  pos.set(4, 1, 3.99);
  expect(standingTop(floor, pos)).toBe(1);
  // Up the ramp (+Z from its foot at z = 4): the floor rises 2 m over 8 m, step by step, never more than a few cm.
  let y = 1;
  for (let z = 3.9; z <= 12; z += 0.1) {
    pos.set(8, y, z);
    const top = standingTop(floor, pos);
    expect(top - y).toBeLessThan(0.05);
    expect(top).toBeGreaterThanOrEqual(y - 1e-9);
    y = top;
    const vel = new THREE.Vector3(0, 0, 1.5);
    pushOutOfCylinders(floor, pos.set(8, y, z), vel, 1.8);
    expect([pos.x, pos.z, vel.z]).toEqual([8, z, 1.5]); // walking up it, nothing pushes back
  }
  expect(y).toBeCloseTo(3, 5);
  expect(topAt(ramp, 8, 6)).toBeCloseTo(1.5, 5);
});

test("a wall blocks the way, and the high side of a ramp is a wall too", () => {
  const wall: CylinderCollider = {
    x: 0,
    z: 0,
    radius: 4.01,
    bottom: 0,
    top: 4,
    box: { hx: 4, hz: 0.2, cos: 1, sin: 0 },
  };
  const pos = new THREE.Vector3(1, 0, 0.3);
  const vel = new THREE.Vector3(0, 0, -2);
  pushOutOfCylinders([wall], pos, vel, 1.8);
  expect(pos.z).toBeCloseTo(0.2 + PLAYER.RADIUS, 5);
  expect(vel.z).toBe(0);
  const side = new THREE.Vector3(12.2, 1, 11.5); // beside the ramp's top end, at its foot's height
  pushOutOfCylinders([ramp], side, new THREE.Vector3(-1, 0, 0), 1.8);
  expect(side.x).toBeCloseTo(12 + PLAYER.RADIUS, 5);
});

test("a player caught inside a foundation (built where they stood) climbs onto it instead of being squeezed out", () => {
  const pos = new THREE.Vector3(1, 0.3, 1);
  const vel = new THREE.Vector3(0, -2, 0);
  pushOutOfCylinders(floor, pos, vel, 1.8);
  expect([pos.x, pos.y, pos.z, vel.y]).toEqual([1, 1, 1, 0]);
});
