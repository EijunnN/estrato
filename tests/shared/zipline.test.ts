import { expect, test } from "bun:test";
import { cableLength, cablePoint, cableSag, nearestOnCable, rayToCable } from "../../src/shared/cables/catenary";
import { nextCable, rideDirection, type ZipCable } from "../../src/shared/cables/zipline";

const at = (x: number, z: number, y = 14) => ({ x, y, z });
const cable = (id: number, a: number, b: number, pa = at(0, 0), pb = at(0, 0)): ZipCable => ({ id, a, b, pa, pb });

test("the cable sags along the same curve the client draws: deepest at the middle, longer than its chord", () => {
  const a = at(0, 0);
  const b = at(120, 0);
  const mid = cablePoint(a, b, 0.5, { x: 0, y: 0, z: 0 });
  expect(mid).toEqual({ x: 60, y: 14 - cableSag(a, b), z: 0 });
  expect(cableSag(a, b)).toBeCloseTo(7.45, 5);
  expect(cableLength(a, b)).toBeGreaterThan(120);
  const near = nearestOnCable(a, b, { x: 30, y: 8, z: 0 });
  expect(near.k).toBeCloseTo(0.25, 1);
  expect(rayToCable({ x: 60, y: 2, z: 0 }, { x: 0, y: 1, z: 0 }, a, b, 20, 0.5)?.k).toBeCloseTo(0.5, 1);
  expect(rayToCable({ x: 60, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, a, b, 20, 0.5)).toBeNull();
});

test("hooking on, the ride goes toward the end the player looks at", () => {
  const c = cable(1, 10, 11, at(0, 0), at(100, 0));
  expect(rideDirection(c, { x: 1, z: 0.2 })).toBe(1);
  expect(rideDirection(c, { x: -1, z: 0.9 })).toBe(-1);
});

test("at a tower, the ride jumps to the cable that leaves most along the look; none if all turn back", () => {
  // Tower 2 at (100, 0) joins: the cable it came on (from tower 1, west), one going on east, one north (-Z).
  const t = { 1: at(0, 0), 2: at(100, 0), 3: at(210, 10), 4: at(100, -110) };
  const came = cable(1, 1, 2, t[1], t[2]);
  const east = cable(2, 3, 2, t[3], t[2]); // stored the other way round: ridden b → a
  const north = cable(3, 2, 4, t[2], t[4]);
  const all = [came, east, north];
  expect(nextCable(2, 1, { x: 1, z: 0 }, all)).toEqual({ cable: east, dir: -1 });
  expect(nextCable(2, 1, { x: 0.2, z: -1 }, all)).toEqual({ cable: north, dir: 1 });
  expect(nextCable(2, 1, { x: -1, z: 0.3 }, all)).toBeNull(); // looking back west: let go at the tower
  expect(nextCable(2, 1, { x: 1, z: 0 }, [came])).toBeNull(); // the end of the line
  expect(nextCable(5, 1, { x: 1, z: 0 }, all)).toBeNull(); // no cable there
});
