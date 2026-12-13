import { expect, test } from "bun:test";
import * as THREE from "three";
import { BeltItems } from "../../../src/client/belts/BeltItems";
import { BAND_DROP, beltGeometry } from "../../../src/client/belts/beltGeometry";
import { layPrompt, startPrompt, takeUpPrompt, variantHint } from "../../../src/client/belts/beltPrompts";
import { CONDUIT, conduitGeometry } from "../../../src/client/gravity/conduit/conduitGeometry";
import { ConduitLook } from "../../../src/client/gravity/conduit/conduitLook";
import { beltUnder } from "../../../src/client/player/beltRide";
import { placeMode } from "../../../src/client/ui/hotbar/hotbarSlots";
import { nextTier } from "../../../src/shared/build/families";
import type { BeltState } from "../../../src/shared/net/protocol";
import { beltPath } from "../../../src/shared/rules/beltCurve";
import { flowSpeed } from "../../../src/shared/rules/belts";

const flat = { height: () => 0 };
const path = beltPath({ x: 0, y: 1, z: 0, dx: 1, dz: 0 }, { x: 12, y: 1, z: 0, dx: -1, dz: 0 }, flat);

/** Every triangle of `geo` whose stored normals point against the way it is wound (it would be drawn inside out). */
function insideOut(geo: THREE.BufferGeometry): number {
  const [pos, nor, idx] = [geo.getAttribute("position"), geo.getAttribute("normal"), geo.getIndex()!];
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  let bad = 0;
  for (let i = 0; i < idx.count; i += 3) {
    [a, b, c].forEach((v, k) => void v.fromBufferAttribute(pos, idx.getX(i + k)));
    n.fromBufferAttribute(nor, idx.getX(i));
    if (b.sub(a).cross(c.sub(a)).dot(n) <= 0) bad++;
  }
  return bad;
}

test("a conduit is an open channel with a glowing strip and a hoop every 2 m, not a band", () => {
  const geo = conduitGeometry(path, flat);
  expect(geo.groups.map((g) => g.materialIndex)).toEqual([0, 1]); // glow, metal: two draw calls, as a belt
  expect(insideOut(geo)).toBe(0);
  expect(insideOut(beltGeometry(path, flat))).toBe(0);
  const pos = geo.getAttribute("position");
  const high = new Set<number>();
  let [top, bottom] = [-Infinity, Infinity];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) - 1;
    if (y > CONDUIT.FLOAT + 0.1) high.add(Math.round(pos.getX(i))); // only hoops reach over the floating items
    if (Math.abs(pos.getX(i) - 6) < 2.5) [top, bottom] = [Math.max(top, y), Math.min(bottom, y)];
  }
  expect([...high].sort((a, b) => a - b)).toEqual([1, 3, 5, 7, 9, 11]);
  expect(top).toBeCloseTo(CONDUIT.FLOAT + CONDUIT.HOOP_RADIUS + 0.03 - BAND_DROP, 2);
  expect(bottom).toBeGreaterThan(-0.6); // the hoop passes under the rail (the stands are further out)
  // The glow group holds the strip and one lining per hoop: between hoops it is far narrower than a belt's band.
  const glow = geo.groups[0]!;
  const idx = geo.getIndex()!;
  let wide = 0;
  for (let i = glow.start; i < glow.start + glow.count; i++) {
    const v = idx.getX(i);
    if (Math.abs(pos.getX(v) - 2) < 0.8) wide = Math.max(wide, Math.abs(pos.getZ(v))); // between two hoops
  }
  expect(wide).toBeLessThan(0.1);
  // A short span still gets its hoop.
  const short = beltPath({ x: 0, y: 1, z: 0, dx: 1, dz: 0 }, { x: 1.6, y: 1, z: 0, dx: -1, dz: 0 }, flat);
  expect(conduitGeometry(short, flat).getAttribute("position").count).toBeGreaterThan(100);
});

test("the strip of a conduit with no powered anchor is dim and its pulse crawls", () => {
  const look = new ConduitLook();
  const [on, slow] = [look.materials(false), look.materials(true)] as THREE.MeshStandardMaterial[][];
  expect(on[1]).toBe(slow[1]!); // one frame material for both
  expect(on[0]!.emissiveIntensity).toBeGreaterThan(slow[0]!.emissiveIntensity * 4);
  look.update(1);
  const moved = [on[0]!, slow[0]!].map((m) => -m.emissiveMap!.offset.y);
  expect(moved[0]! / moved[1]!).toBeCloseTo(4, 6);
});

test("items fly through a conduit at 6 m/s, floating over the rail with a gentle bob", () => {
  const view = new BeltItems();
  view.sync(1, [{ id: 1, item: "coal", d: 0 }]);
  view.sync(2, [{ id: 2, item: "coal", d: 0 }]);
  const heights: number[][] = [[], []];
  const m = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    view.update(1 / 60, (id) => ({
      ...{ path, length: path.length, speed: flowSpeed({ tier: id === 1 ? 3 : 1 }) },
      lift: id === 1 ? CONDUIT.FLOAT : 0,
    }));
    const mesh = view.group.children[0] as THREE.InstancedMesh;
    for (const k of [0, 1]) {
      mesh.getMatrixAt(k, m);
      heights[k]!.push(m.elements[13]! - (1 - BAND_DROP));
    }
  }
  expect(view.positions(1).get(1)).toBeCloseTo(9, 3); // 1.5 s at 6 m/s
  expect(view.positions(2).get(2)).toBeCloseTo(2.25, 3);
  expect(heights[1]!.every((h) => Math.abs(h) < 1e-6)).toBe(true); // on the band
  const [lo, hi] = [Math.min(...heights[0]!), Math.max(...heights[0]!)];
  expect(lo).toBeGreaterThan(CONDUIT.FLOAT - 0.05);
  expect(hi).toBeLessThan(CONDUIT.FLOAT + 0.05);
  expect(hi - lo).toBeGreaterThan(0.03); // it bobs
});

test("a conduit carries the player at 6 m/s, or at 1.5 while it is slow", () => {
  const speed = (belt: { tier: 3; slow?: boolean }) => beltUnder(1, 1, 0, [{ path, ...belt }])?.vx;
  expect(speed({ tier: 3 })).toBeCloseTo(6, 6);
  expect(speed({ tier: 3, slow: true })).toBeCloseTo(1.5, 6);
});

test("laying cycles through the kinds carried, and the prompts and the bar know the conduit", () => {
  const all = { belt: 5, belt2: 5, grav_conduit: 9 };
  expect([1, 2, 3].map((t) => nextTier(t as 1 | 2 | 3, all))).toEqual([2, 3, 1]);
  expect([nextTier(1, { belt: 5, grav_conduit: 1 }), nextTier(3, { belt: 5, grav_conduit: 1 })]).toEqual([3, 1]);
  expect([nextTier(2, { belt2: 5 }), nextTier(1, {})]).toEqual([null, null]);
  expect(placeMode("grav_conduit")).toBe("belt");
  expect(startPrompt(null, null, false, all, 3).label).toContain("9 conductos · R: Mk1");
  expect(startPrompt(null, null, false, all, 1).label).toContain("5 cintas · R: Mk2");
  expect(startPrompt(null, null, false, all, 2).label).toContain("5 Mk2 · R: Conducto");
  expect([variantHint(2, all), variantHint(3, all), variantHint(1, { belt: 1 })]).toEqual([
    "E variante · Mk2 → Conducto",
    "E variante · Conducto → Cinta",
    undefined,
  ]);
  const source = { machine: { id: 1, type: "storage" } as never, port: 1 };
  expect(layPrompt(source, "in", null, null, all, 3).label).toStartWith("Conducto desde");
  const belt = (tier?: 2 | 3): BeltState => ({
    ...{ id: 1, from: 1, fromPort: 1, to: 2, toPort: 0, length: 8, cost: 4, items: [] },
    ...(tier ? { tier } : {}),
  });
  expect(takeUpPrompt(belt(), 3, all)).toEqual({
    key: "CLIC",
    label: "mejorar a conducto (4 de 9 conductos) · E quitar, devuelve 4 cintas",
  });
  expect(takeUpPrompt(belt(2), 3, { grav_conduit: 1 }).label).toBe(
    "Conducto: necesitas 4 (tienes 1) · E quitar, devuelve 4 Mk2",
  );
  expect(takeUpPrompt(belt(3), 3, all)).toEqual({ key: "E", label: "Quitar conducto · devuelve 4 conductos" });
  expect(takeUpPrompt(belt(3), 2, all).key).toBe("E"); // nothing downgrades a conduit
  expect(takeUpPrompt(belt(), 2, all).label).toStartWith("mejorar a Mk2 (4 de 5 Mk2)");
});
