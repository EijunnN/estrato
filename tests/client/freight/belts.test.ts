import { expect, test } from "bun:test";
import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Texture } from "three";
import { queued, switchBand } from "../../../src/client/gravity/conduit/beltMotion";
import type { BeltState } from "../../../src/shared/net/protocol";
import { trainRig } from "../../support/trainRig";

test("a jam stops only after the last gap closes, even on a short queue", () => {
  const s: Pick<BeltState, "length" | "items" | "tier"> = {
    tier: 5,
    length: 6.004,
    items: [
      { id: 1, item: "coal", d: 6 },
      { id: 2, item: "coal", d: 4 },
    ],
  };
  expect(queued(s)).toBeFalse();
  s.items[1]!.d = 5.25;
  expect(queued(s)).toBeTrue();
  expect(queued({ ...s, tier: 3 })).toBeFalse();
  expect(queued({ ...s, items: [] })).toBeFalse();
});
test("parking and restarting preserve UV phase without moving side rails", () => {
  const g = new BufferGeometry();
  const uv = new Float32BufferAttribute([0, 0, 1, 1, 0, 2, 1, 3], 2);
  g.setAttribute("uv", uv);
  g.setIndex([0, 1, 2, 1, 2, 3]);
  g.addGroup(0, 3, 0);
  const map = new Texture(),
    band = new MeshStandardMaterial({ map });
  map.offset.y = -0.25;
  switchBand(g, band, true);
  expect(uv.getY(2)).toBe(1.75);
  map.offset.y = -0.75;
  switchBand(g, band, false);
  expect(uv.getY(2) + map.offset.y).toBe(1.75);
  expect(uv.getY(3)).toBe(3);
});
test("Mk3–5 queues hold their positions against a full store and resume on space", () => {
  for (const tier of [4, 5, 6] as const) {
    const r = trainRig(),
      m = r.build.machines;
    const a = m.add("storage", 0, 0, 0, 0, null),
      b = m.add("storage", 15, 0, 0, 0, null);
    a.items.copper_ingot = 300;
    b.items.coal = 600;
    const snapshot = r.build.belts.add({ from: a.id, fromPort: 1, to: b.id, toPort: 0 }, 10, 5, tier);
    const line = r.build.belts.all.get(snapshot.id)!;
    r.run(6);
    expect(queued(line)).toBeTrue();
    const held = structuredClone(line.items);
    r.run(1);
    expect(line.items).toEqual(held);
    b.items = {};
    r.run(2);
    expect(b.items.copper_ingot).toBeGreaterThan(0);
    expect(line.items[0]?.id).not.toBe(held[0]?.id);
  }
});
