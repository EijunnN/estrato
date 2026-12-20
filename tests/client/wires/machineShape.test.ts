import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { hangCable } from "../../../src/client/machines/cableGeometry";
import { machineColliders } from "../../../src/client/machines/footprint";
import { bodyOf } from "../../../src/client/machines/shape/body";
import { pushOutOfCylinders, standingTop } from "../../../src/client/player/collision";
import { CableSites } from "../../../src/client/wires/CableSites";
import { refreshSpans } from "../../../src/client/wires/refreshSpans";
import { Colliders } from "../../../src/client/world/physics/Colliders";
import { blankMachine } from "../../../src/server/machines/consumers";
import { cablePoint } from "../../../src/shared/cables/catenary";

const scene = (await new GLTFLoader().parseAsync(await Bun.file("assets/machines/machines.glb").arrayBuffer(), ""))
  .scene;
scene.add((await new GLTFLoader().parseAsync(await Bun.file("assets/machines/assembler.glb").arrayBuffer(), "")).scene);
function model(type: string) {
  const mesh = scene.getObjectByName(`${type}_body`);
  if (!(mesh instanceof Mesh)) throw new Error(type);
  return mesh;
}
const turbine = model("turbine");
const body = bodyOf([turbine]);
const site = { id: 3, x: 0, z: 0, rot: 0 };
const ground = { height: () => 0 };
test("an existing wire clears the real turbine casing and steam tower and drops back on dismantle", () => {
  for (const z of [0.6, -1.55]) {
    const a = new Vector3(-8, 2, z),
      b = new Vector3(8, 2, z);
    const sites = new CableSites();
    const span = hangCable(a, b, 0.03, ground);
    const mesh = new Mesh(span.geometry);
    const zip = { id: 8, a: 1, b: 2, pa: a, pb: b, profile: span.profile };
    sites.add(site, 0, body);
    refreshSpans([{ mesh, zip }], [], ground, [], sites);
    expect(zip.profile).toBeDefined();
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    let closest = Infinity;
    for (let i = 0; i <= 320; i++) {
      const p = cablePoint(a, b, i / 320, new Vector3(), zip.profile);
      ray.ray.origin.set(p.x, 12, p.z);
      const hit = ray.intersectObject(turbine, false)[0];
      if (hit) closest = Math.min(closest, p.y - hit.point.y);
    }
    expect(closest).toBeFinite();
    expect(closest).toBeGreaterThan(0.03);
    sites.remove(site.id);
    refreshSpans([{ mesh, zip }], [], ground, [], sites);
    expect(zip.profile).toEqual(span.profile);
    mesh.geometry.dispose();
    if (!Array.isArray(mesh.material)) mesh.material.dispose();
  }
});
test("a rotated machine above a cable leaves the lower level free", () => {
  const sites = new CableSites();
  const a = new Vector3(1.55, 2, -8),
    b = new Vector3(1.55, 2, 8);
  sites.add({ ...site, rot: -Math.PI / 2 }, 6, body);
  expect(sites.along(a, b, ground).height(1.55, -0.2)).toBe(0);
  sites.remove(site.id);
  sites.add({ ...site, rot: -Math.PI / 2 }, 0, body);
  expect(sites.along(a, b, ground).height(1.55, -0.2)).toBeGreaterThan(7);
});
test("walk onto the turbine skid, stop at the cylinder and release the entire collider on removal", () => {
  const grid = new Colliders();
  const m = blankMachine({ ...site, type: "turbine", node: null, recipe: null, hue: 0 });
  for (const c of machineColliders(m, 0, body)) grid.add(c, "machine:3");
  const near = grid.query(2, 0, 5, new Set());
  const pos = new Vector3(2, 0, -3.6),
    vel = new Vector3(0, 0, 2);
  for (let i = 0; i < 80; i++) {
    pos.z += 0.05;
    pushOutOfCylinders(near, pos, vel, 1.8);
    pos.y = Math.max(0, standingTop(near, pos));
    if (i === 30) expect(pos.z).toBeCloseTo(-2.05);
  }
  expect(pos.y).toBeCloseTo(0.3);
  expect(pos.z).toBeLessThan(0);
  expect(pos.z).toBeGreaterThan(-1.3);
  grid.removeOwner("machine:3");
  expect(grid.query(2, 0, 5, near).size).toBe(0);
});
test("other industrial models also retain accessible low edges", () => {
  for (const type of ["generator", "smelter", "refinery", "manufacturer", "storage", "assembler"]) {
    const mesh = model(type);
    const shape = bodyOf([mesh]);
    expect(bodyOf([mesh])).toBe(shape);
    expect(shape.patches.some((p) => p.top < 0.45)).toBe(true);
    expect(shape.patches.some((p) => p.top > 1)).toBe(true);
  }
});
