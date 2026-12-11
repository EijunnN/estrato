import { expect, test } from "bun:test";
import * as THREE from "three";
import { machineMaterial, structureMaterial } from "../../src/client/materials/industrialMaterial";
import { QUALITY } from "../../src/client/render/Quality";
import { Grass } from "../../src/client/world/grass/Grass";
import { tuftGeometry } from "../../src/client/world/grass/tuft";
import { Ground } from "../../src/client/world/streaming/Ground";
import { LocalHeightmap } from "../../src/client/world/streaming/LocalHeightmap";
import {
  GRASS_EDGE,
  GRAVEL_EDGE,
  MAX_SITES,
  nearestSites,
  siteDistance,
  siteUniforms,
} from "../../src/client/world/terrain/siteMask";
import { createTerrainMaterial } from "../../src/client/world/terrain/terrainMaterial";
import { MACHINES } from "../../src/shared/data/machines";
import { WorldGen } from "../../src/shared/world/worldgen";

const ground = { height: () => 1 };
const machine = { x: 0, z: 0, type: "generator" as const };
const slab = { id: 1, x: 12, y: 2, z: 0, rot: 0, type: "foundation" as const };
test("site edges use the placement radius, square corners, and a wider gravel apron", () => {
  nearestSites(ground, [machine], [slab], 0, 0);
  const r = MACHINES.generator.radius;
  expect(siteDistance(0, 0)).toBe(-r);
  expect(siteDistance(0.6 * r, 0.8 * r)).toBeCloseTo(0);
  expect(siteDistance(r + 0.6, 0)).toBeCloseTo(GRASS_EDGE);
  expect(GRAVEL_EDGE).toBeGreaterThan(GRASS_EDGE);
  expect(siteDistance(16, 4)).toBe(0);
  expect(siteDistance(16 + GRAVEL_EDGE, 4)).toBeCloseTo(GRAVEL_EDGE);
  expect(siteDistance(12, 0)).toBe(-4);
});
test("site uniforms prioritize nearby contacts, cap count and retire stale entries", () => {
  const list = Array.from({ length: MAX_SITES + 10 }, (_, i) => ({ ...machine, x: i }));
  nearestSites(ground, list, [], 50, 0);
  expect(siteUniforms.uSiteCount.value).toBe(MAX_SITES);
  expect(siteUniforms.uSites.value.map((v) => v.x)).toEqual(
    list
      .slice(-MAX_SITES)
      .reverse()
      .map((m) => m.x),
  );
  nearestSites(
    ground,
    [
      { ...machine, y: 9 },
      { ...machine, type: "pump" },
    ],
    [
      { ...slab, y: 12 },
      { ...slab, type: "wall" },
    ],
    0,
    0,
  );
  expect(siteUniforms.uSiteCount.value).toBe(0);
  expect(siteDistance(49, 0)).toBe(Infinity);
  nearestSites({ height: () => -10 }, [machine], [slab], 0, 0);
  expect(siteUniforms.uSiteCount.value).toBe(0);
});
test("tuft has three independently indexed, nondegenerate curved ribbons", () => {
  const geo = tuftGeometry();
  const pos = geo.getAttribute("position");
  expect(pos.count).toBe(21);
  for (const attr of Object.values(geo.attributes)) {
    expect(attr.count).toBe(pos.count);
    expect(Array.from(attr.array).every(Number.isFinite)).toBe(true);
  }
  const indices = geo.getIndex()!;
  expect(indices.count).toBe(45);
  const point = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, indices.getX(i));
  for (let i = 0; i < 45; i += 3) {
    for (let j = 0; j < 3; j++) expect(Math.floor(indices.getX(i + j) / 7)).toBe(Math.floor(i / 15));
    expect(new THREE.Triangle(point(i), point(i + 1), point(i + 2)).getArea()).toBeGreaterThan(0);
  }
  expect(new Set([6, 13, 20].map((i) => pos.getY(i))).size).toBe(3);
});

// Exercise the actual Three.js standard shader hooks without requiring a DOM or GL context in Bun.
function build(material: THREE.Material) {
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  for (const src of [shader.vertexShader, shader.fragmentShader]) {
    expect(src).not.toMatch(/undefined|NaN|\$\{/);
    expect(src.split("void main()")).toHaveLength(2);
    expect(src.split("{").length).toBe(src.split("}").length);
  }
  expect(shader.vertexShader).toContain("vFogDepth *=");
  return shader;
}
test("grass and terrain share the same site and sun uniforms at every quality level", () => {
  const terrain = build(createTerrainMaterial());
  expect(terrain.fragmentShader).toContain("bed=strata(wp,wn,fine)");
  expect(terrain.fragmentShader).toContain("siteDistance(wp.xz)");
  const hm = new LocalHeightmap(new Ground(new WorldGen(42)));
  for (const q of Object.values(QUALITY)) {
    const { mesh } = new Grass(hm, q);
    const geo = mesh.geometry as THREE.InstancedBufferGeometry;
    expect((geo.instanceCount * geo.getIndex()!.count) / 3).toBeLessThanOrEqual(
      (2 * q.grassRadius) ** 2 * q.grassDensity * 0.785 * 5,
    );
    const grass = build(mesh.material as THREE.Material);
    expect(grass.vertexShader).toContain("siteDistance(base)");
    for (const key of [...Object.keys(siteUniforms), "uSolar"]) {
      expect(grass.uniforms[key]).toBeDefined();
      expect(grass.uniforms[key]).toBe(terrain.uniforms[key]);
    }
  }
});
test("industrial shader preserves baked channels, lighting and emissive output", () => {
  for (const mat of [machineMaterial(180), structureMaterial()]) {
    const shader = build(mat);
    for (const attr of ["_rough", "_metal", "_glow", "_tint"]) expect(shader.vertexShader).toContain(attr);
    expect(shader.fragmentShader).toContain("roughnessFactor = vRough");
    expect(shader.fragmentShader).toContain("metalnessFactor = vMetal");
    expect(shader.fragmentShader).toContain("vGlow * 2.6");
    expect(shader.fragmentShader).toContain("normal = indBump");
    expect(shader.fragmentShader).toContain("#include <lights_physical_fragment>");
  }
});
