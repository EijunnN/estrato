import { expect, test } from "bun:test";
import * as THREE from "three";
import { pushOutOfCylinders } from "../../src/client/player/collision";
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
