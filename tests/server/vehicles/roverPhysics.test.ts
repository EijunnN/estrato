import { expect, test } from "bun:test";
import { WORLD } from "../../../src/shared/data/constants";
import { parked, type RoverState } from "../../../src/shared/vehicles/rover";
import { type Road, stepRover, surface } from "../../../src/shared/vehicles/roverPhysics";

function road(height = (x: number, z: number) => 3 + 0 * (x + z)): Road {
  return {
    world: { height, vegetationChunk: (cx, cz) => ({ cx, cz, trees: [], rocks: [], branches: [] }) },
    machines: [],
    structures: [],
    rovers: [],
    felled: () => false,
  };
}
function car(): RoverState {
  return {
    ...parked,
    id: 1,
    x: 0,
    y: 3,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    lights: false,
    hue: 180,
    fuel: {},
    fuelMJ: 50,
    trunk: {},
  };
}
test("throttle, top speed, handbrake slide, reverse", () => {
  const r = car(),
    d = road();
  for (let i = 0; i < 240; i++) stepRover(r, d, 1 / 60, 1, 0, false);
  expect(r.speed).toBe(20);
  expect(r.z).toBeLessThan(-40);
  for (let i = 0; i < 90; i++) stepRover(r, d, 1 / 60, 0, 1, true);
  expect(r.speed).toBe(0);
  expect(r.yaw).toBeGreaterThan(0);
  for (let i = 0; i < 100; i++) stepRover(r, d, 1 / 60, -1, 0, false);
  expect(r.speed).toBe(-8);
});
test("suspension conforms to a slope, ramps and foundations without snapping onto the next storey", () => {
  const r = car(),
    d = road((x, z) => 3 + x * 0.2 - z * 0.3);
  stepRover(r, d, 0.05, 0, 0, false);
  expect(r.pitch).toBeGreaterThan(0.1);
  expect(r.roll).toBeGreaterThan(0);
  r.y = 4; // At the midpoint of a 2 m ramp.
  d.structures = [{ id: 1, x: 0, z: 0, y: 3, type: "ramp", rot: 0 }];
  expect(surface(d, r).pitch).toBeCloseTo(-Math.atan(0.25));
  d.structures[0].type = "foundation";
  d.structures[0].y = 4;
  d.structures.push({ ...d.structures[0], id: 2, y: 8, type: "roof" });
  expect(surface(d, r).y).toBe(4);
});
test("deep water, walls, trees and machine bodies stop the chassis", () => {
  const r = car(),
    d = road(() => WORLD.SEA_LEVEL - 0.36);
  r.y = WORLD.SEA_LEVEL;
  expect(stepRover(r, d, 0.05, 1, 0, false)).toBe("Agua profunda");
  expect(r.z).toBe(0);
  expect(r.speed).toBe(0);
  const flat = road();
  r.y = 3;
  flat.structures.push({ id: 1, x: 0, y: 3, z: -2, type: "wall", rot: 0 });
  expect(surface(flat, r).reason).toBeTruthy();
  flat.structures = [];
  flat.world.vegetationChunk = (cx, cz) => ({
    cx,
    cz,
    rocks: [],
    branches: [],
    trees: [{ id: 7, x: 0, y: 3, z: -1, species: 0, scale: 1, rot: 0 }],
  });
  expect(surface(flat, r).reason).toBe("Árbol en medio");
  flat.felled = (id) => id === 7;
  expect(surface(flat, r).reason).toBeUndefined();
  flat.machines.push({ type: "smelter", node: null, x: 0, z: -2 });
  expect(surface(flat, r).reason).toBeTruthy();
});
