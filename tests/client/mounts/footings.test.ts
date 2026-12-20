import { expect, test } from "bun:test";
import { Matrix4, Mesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mountHardware, sill } from "../../../src/client/machines/mounts/footings";

async function load(file: string) {
  const data = await Bun.file(`assets/machines/${file}.glb`).arrayBuffer();
  return (await new GLTFLoader().parseAsync(data, "")).scene;
}
const scene = await load("machines");
scene.add(await load("assembler"));
test("production models get bolted steel seats without changing the source or moving upper parts", () => {
  const floor = {
    height: () => {
      throw new Error("deck mount sampled ground");
    },
  };
  for (const type of ["generator", "smelter", "storage", "assembler", "battery", "turbine"] as const) {
    const body = scene.getObjectByName(`${type}_body`);
    if (!(body instanceof Mesh)) throw new Error(type);
    const original = body.geometry;
    const g = sill(original);
    expect(sill(original)).toBe(g);
    expect(g.boundingBox!.min.y).toBeCloseTo(-0.028);
    expect(original.boundingBox!.min.y).toBeCloseTo(-0.8);
    expect(g.boundingBox!.max.y).toBeCloseTo(original.boundingBox!.max.y);
    const bolts = mountHardware(original, type, new Vector3(), 0, true, floor);
    expect(bolts?.count).toBe(24);
    bolts?.dispose();
  }
});
test("each hydraulic shoe follows the slope after rotation; pontoons remain intact", async () => {
  const body = scene.getObjectByName("generator_body");
  if (!(body instanceof Mesh)) throw new Error("generator");
  const ground = { height: (x: number, z: number) => 3 - 0.35 + 0.06 * (x - 10) + 0.04 * (z - 10) };
  const hardware = mountHardware(body.geometry, "generator", new Vector3(10, 3, 10), Math.PI / 2, false, ground)!;
  expect(hardware.count).toBe(40);
  for (let i = 0; i < 40; i += 10) {
    const m = new Matrix4();
    hardware.getMatrixAt(i, m);
    const local = new Vector3().setFromMatrixPosition(m);
    expect(local.y - 0.015).toBeCloseTo(ground.height(10 + local.z, 10 - local.x) - 3, 5);
  }
  hardware.dispose();
  for (const type of ["hydro", "pump"] as const) {
    const asset = type === "pump" ? scene : await load("hydro");
    const part = asset.getObjectByName(`${type}_body`);
    if (!(part instanceof Mesh)) throw new Error(type);
    expect(mountHardware(part.geometry, type, new Vector3(), 0, false, ground)).toBeUndefined();
  }
});
