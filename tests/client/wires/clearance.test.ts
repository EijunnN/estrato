import { expect, test } from "bun:test";
import { Mesh, Vector3 } from "three";
import { hangCable } from "../../../src/client/machines/cableGeometry";
import { refreshSpans } from "../../../src/client/wires/refreshSpans";
import { cablePoint, nearestOnCable, rayToCable } from "../../../src/shared/cables/catenary";
import { cableProfile } from "../../../src/shared/cables/clearance";

const slab = { type: "foundation", id: 12, x: 0, y: 7, z: 0, rot: 0 } as const;
const gen = new Vector3(-1.5, slab.y + 2.67, 0);
const pump = new Vector3(12, 1.05, 0);
const sand = { height: (x: number) => Math.min(6, 6 - (x - 5) * 1.3) };
test("generator on slab to pump: tube, targeting and zipline clear the slab edge and beach", () => {
  const { geometry, profile } = hangCable(gen, pump, 0.03, sand, [slab]);
  expect(profile).toBeDefined();
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    expect(pos.getY(i)).toBeGreaterThan(x <= 4 ? 7 : sand.height(x));
  }
  const reverse = cableProfile(pump, gen, sand, [slab]);
  for (let i = 0; i <= 100; i++) {
    const p = cablePoint(gen, pump, i / 100, new Vector3(), profile);
    expect(p.y).toBeCloseTo(cablePoint(pump, gen, 1 - i / 100, new Vector3(), reverse).y, 5);
    expect(p.distanceTo(geometry.parameters.path.getPointAt(i / 100))).toBeLessThan(0.0001);
  }
  const mid = cablePoint(gen, pump, 0.5, new Vector3(), profile);
  expect(nearestOnCable(gen, pump, mid, profile).d).toBeCloseTo(0);
  expect(rayToCable({ ...mid, z: 2 }, { x: 0, y: 0, z: -1 }, gen, pump, 5, 0.2, profile)?.k).toBeCloseTo(0.5);
  geometry.dispose();
});
test("preserve unobstructed sag below a raised floor and rest low runs over flat terrain", () => {
  const a = new Vector3(0, 1, 0),
    b = new Vector3(24, 1, 0);
  expect(cableProfile(a, b, { height: () => -3 }, [slab])).toBeUndefined();
  const profile = cableProfile(a, b, { height: () => 0 });
  expect(cablePoint(a, b, 0.5, new Vector3(), profile).y).toBeCloseTo(0.038, 3);
});

test("laying the next slab raises a live wire, removing it restores the prior route", () => {
  const a = new Vector3(-3, 4, 0),
    b = new Vector3(23, 0.65, 0),
    ground = { height: () => 0 };
  const first = { ...slab, y: 2.5 },
    second = { ...first, x: 8, id: 13 };
  const { geometry, profile } = hangCable(a, b, 0.03, ground, [first]);
  const mesh = new Mesh(geometry);
  const zip = { id: 1, a: 2, b: 3, pa: a, pb: b, profile };
  const cables = [{ mesh, zip }];
  let disposed = false;
  geometry.addEventListener("dispose", () => {
    disposed = true;
  });
  refreshSpans(cables, [second], ground, [first, second]);
  expect(disposed).toBeTrue();
  expect(zip.profile).toEqual(cableProfile(a, b, ground, [second, first]));
  for (let i = 0; i <= 150; i++) {
    const k = i / 150;
    const q = cablePoint(a, b, k, new Vector3(), zip.profile);
    if (q.x <= 12) expect(q.y).toBeGreaterThan(2.53);
    expect(mesh.geometry.parameters.path.getPointAt(k).distanceTo(q)).toBeLessThan(0.0001);
  }
  const current = mesh.geometry;
  refreshSpans(cables, [{ ...first, z: 400 }], ground, [first, second]);
  expect(mesh.geometry).toBe(current);
  refreshSpans(cables, [second], ground, [first]);
  expect(zip.profile).toEqual(profile);
  mesh.geometry.dispose();
  if (!Array.isArray(mesh.material)) mesh.material.dispose();
});
test("a cable lying on sand is lifted onto a new slab but stays under a clear bridge", () => {
  const a = new Vector3(-12, 1, 0),
    b = new Vector3(12, 1, 0),
    ground = { height: () => 0 };
  const bridge = { ...slab, y: 5 };
  const base = { ...slab, id: 18, y: 1.04 };
  const under = cableProfile(a, b, ground, [bridge]);
  expect(under).toEqual(cableProfile(a, b, ground));
  const on = cableProfile(a, b, ground, [base, bridge]);
  expect(cablePoint(a, b, 0.5, new Vector3(), on).y).toBeCloseTo(1.078, 3);
  const thick = cableProfile(a, b, ground, [base], 0.07);
  expect(cablePoint(a, b, 0.5, new Vector3(), thick).y).toBeCloseTo(1.118, 3);
});
