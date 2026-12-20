import { expect, test } from "bun:test";
import { Mesh, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { NexusScan } from "../../../src/client/machines/shape/nexus";
import { MACHINES } from "../../../src/shared/data/machines";
import { boundsOf, readGlb } from "../../support/glb";

const path = "assets/machines/nexus.glb";

test("NX-01 keeps both belt throats open, its screen aligned and the mast within the launch height", async () => {
  const model = await readGlb(path);
  const [lo, hi] = boundsOf(model, "nexus_screen");
  expect(hi[0]! - lo[0]!).toBeCloseTo(1.4);
  expect((hi[1]! + lo[1]!) / 2).toBeCloseTo(1.22);
  const [, top] = boundsOf(model, "nexus_body");
  expect(top[1]!).toBeCloseTo(MACHINES.nexus.height);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(path).arrayBuffer(), "");
  const body = scene.getObjectByName("nexus_body")!;
  for (const { x, y, z } of MACHINES.nexus.ports) {
    const origin = new Vector3(x, y, z);
    const direction = new Vector3(-Math.sign(x), 0, 0);
    const ray = new Raycaster(origin, direction);
    expect(ray.intersectObject(body)[0]!.distance).toBeGreaterThan(0.36);
    ray.set(origin.addScaledVector(direction, 0.057), new Vector3(0, -1, 0));
    expect(ray.intersectObject(body)[0]!.point.y).toBeCloseTo(0.763, 2);
  }
});

test("nexus scanner idles, spins up, flashes once on completion and preserves launch boost", () => {
  const ring = new Mesh(),
    crystal = new Mesh(),
    flux = new Mesh();
  const light = new MeshStandardMaterial();
  const scan = new NexusScan(
    new Map([
      ["nexus_ring", ring],
      ["nexus_crystal", crystal],
      ["nexus_flux", flux],
    ]),
    light,
  );
  scan.update(1, 0, 0);
  expect(ring.rotation.y).toBe(0);
  const idle = light.emissiveIntensity;
  scan.update(1, 1, 0);
  expect(ring.rotation.y).toBeCloseTo(0.9);
  scan.complete();
  scan.update(0.1, 0, 0);
  expect(light.emissiveIntensity).toBeGreaterThan(idle);
  expect(crystal.position.y).toEqual(flux.position.y);
  expect(crystal.rotation.y).toEqual(flux.rotation.y);
  scan.update(2, 0, 0);
  expect(light.emissiveIntensity).toBeCloseTo(idle);
  scan.update(0.5, 0, 14);
  expect(ring.rotation.y).toBeCloseTo(7.9);
});
