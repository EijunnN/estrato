import { expect, test } from "bun:test";
import * as THREE from "three";
import { aimPort } from "../../../src/client/belts/beltTargets";
import { blankMachine } from "../../../src/server/machines/consumers";

const flat = { height: () => 0 };
const splitter = blankMachine({ id: 7, type: "splitter", x: 0, z: 0, rot: 0, hue: 0, node: null });
/** The port aimed at from `eye` looking at the point (x, 0.9, z), or null. */
const aim = (eye: [number, number, number], x: number, z: number, kind?: "in" | "out") => {
  const o = new THREE.Vector3(...eye);
  const d = new THREE.Vector3(x, 0.9, z).sub(o).normalize();
  return aimPort([splitter], flat, o, d, kind, 30)?.port ?? null;
};

test("aiming at a splitter picks the mouth in sight, never the one hidden behind it", () => {
  expect(aim([0, 1.6, 7], 0, 1.2)).toBe(1); // front output, seen from the front
  expect(aim([0, 1.6, 7], 0, 1.2, "in")).toBeNull(); // the input is on the far side, on the same line of sight
  expect(aim([0, 1.6, -7], 0, -1.2)).toBe(0); // from behind: the input
  expect(aim([7, 1.6, 1], 1.2, 0)).toBe(2); // +X side
  expect(aim([-7, 1.6, -1], -1.2, 0)).toBe(3); // -X side
});
