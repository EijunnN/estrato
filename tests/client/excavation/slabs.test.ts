import { expect, test } from "bun:test";
import { MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { ChunkManager } from "../../../src/client/world/streaming/ChunkManager";
import { Ground } from "../../../src/client/world/streaming/Ground";
import { LocalHeightmap } from "../../../src/client/world/streaming/LocalHeightmap";
import { type StructureState, surfaceHeight } from "../../../src/shared/data/structures";
import { WorldGen } from "../../../src/shared/world/worldgen";

class Hill extends WorldGen {
  override height(x: number, z: number) {
    return 12 + x * 0.3 - z * 0.1;
  }
}
const slab: StructureState = { id: 1, type: "foundation", x: -2, z: 2, rot: Math.PI / 2, y: 9 };

test("a slab crossing four chunks clears the rendered triangles and walking surface, even after streaming", () => {
  const world = new Hill(3);
  const ground = new Ground(world);
  const manager = new ChunkManager(
    world,
    ground,
    new MeshBasicMaterial(),
    { onVegetationLoad() {}, onVegetationUnload() {} },
    1,
    -1,
  );
  const ray = new Raycaster();
  function rendered(x: number, z: number) {
    ray.set(new Vector3(x, 50, z), new Vector3(0, -1, 0));
    return ray.intersectObjects(manager.group.children)[0]!.point.y;
  }
  manager.preload(0, 0);
  const original = rendered(-1, 1);
  ground.cuts.change(slab);
  manager.preload(0, 0);
  for (const x of [-6, -5.99, -0.01, 0, 1.99, 2])
    for (const z of [-2, -1.99, 0, 0.01, 5.99, 6]) {
      expect(rendered(x, z)).toBeLessThan(9);
      expect(rendered(x, z)).toBeCloseTo(ground.height(x, z), 4);
      expect(surfaceHeight(world, [slab], x, z)).toBe(9);
    }
  expect(ground.height(-1, 1, true)).toBeCloseTo(original);
  expect(ground.height(10, 10)).toBeCloseTo(world.height(10, 10));
  manager.preload(512, 512);
  manager.preload(0, 0);
  expect(rendered(-1, 1)).toBeLessThan(9);
  ground.cuts.change(slab, true);
  manager.preload(0, 0);
  expect(rendered(-1, 1)).toBeCloseTo(original);
  expect(ground.height(-1, 1)).toBeCloseTo(original);
});

test("distant LODs clear even corners between grid vertices", () => {
  const ground = new Ground(new Hill(2));
  ground.cuts.change(slab);
  for (const res of [12, 24, 48]) {
    const step = 48 / res;
    for (const cx of [-1, 0])
      for (const cz of [-1, 0]) {
        const read = ground.cuts.sampler(cx, cz, res, () => 15);
        for (const x of [Math.floor((-6 * res) / 64), Math.ceil((2 * res) / 64)])
          for (const z of [Math.floor((-2 * res) / 64), Math.ceil((6 * res) / 64)]) {
            if (Math.floor(x / res) === cx && Math.floor(z / res) === cz)
              expect(read(x * step, z * step)).toBeLessThan(9);
          }
      }
  }
});

test("overlapping floors restore independently, never raise valleys and refresh the stationary GPU map", () => {
  const ground = new Ground(new Hill(5));
  const map = new LocalHeightmap(ground);
  const center = Math.floor(map.data.length / 2);
  map.update(0, 0);
  const upper = { ...slab, id: 2, y: 11 };
  const neighbor = { ...slab, id: 3, x: 6 };
  ground.cuts.change({ ...slab, type: "roof" });
  expect(map.update(0, 0)).toBe(false);
  for (const s of [upper, slab, neighbor]) ground.cuts.change(s);
  expect(map.update(0, 0)).toBe(true);
  expect(map.data[center]).toBeCloseTo(8.88);
  ground.cuts.change(slab, true);
  expect(ground.height(0, 0)).toBeCloseTo(10.88);
  expect(ground.height(2, 2)).toBeCloseTo(8.88);
  expect(ground.height(-6, 6)).toBeCloseTo(ground.height(-6, 6, true));
  ground.cuts.change(upper, true);
  ground.cuts.change(neighbor, true);
  expect(map.update(0, 0)).toBe(true);
  expect(map.data[center]).toBe(12);
});
