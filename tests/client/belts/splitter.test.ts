import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Sorter } from "../../../src/client/machines/shape/sorter";
import { MACHINES } from "../../../src/shared/data/machines";

test("the DV-01 tunnels admit a belt at every authored port and have a roller bed below", async () => {
  const data = await Bun.file("assets/machines/splitter.glb").arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  const body = scene.getObjectByName("splitter_body");
  if (!(body instanceof Mesh)) throw new Error("Missing splitter body");
  for (const { x, y, z, yaw } of MACHINES.splitter.ports) {
    const origin = new Vector3(x, y, z);
    const inward = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const ray = new Raycaster(origin, inward);
    expect(ray.intersectObject(body)[0]!.distance).toBeGreaterThan(0.35);
    ray.set(origin.addScaledVector(inward, 0.057), new Vector3(0, -1, 0));
    expect(ray.intersectObject(body)[0]!.point.y).toBeCloseTo(0.763, 2);
  }
});

test("splitter indexes on dispatch and stays still on stalled, repeated or removed cargo", () => {
  const mesh = new Mesh();
  const drive = new Sorter(mesh);
  const a = { item: "coal" as const, id: 1, d: 0 };
  const b = { ...a, id: 2 };
  drive.dispatch([], [a]);
  drive.update(0.1);
  expect(mesh.rotation.y).toBeGreaterThan(0);
  drive.dispatch([a], [{ ...a, d: 0.1 }]);
  drive.update(1);
  expect(mesh.rotation.y).toBeCloseTo(Math.PI / 4);
  drive.dispatch([a], [a, b]);
  drive.update(1);
  drive.dispatch([a, b], [a]);
  drive.dispatch([a], []);
  drive.update(10);
  expect(mesh.rotation.y).toBeCloseTo(Math.PI / 2);
});
