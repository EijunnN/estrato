import { expect, test } from "bun:test";
import { buildRig } from "../../support/buildRig";

function line() {
  const rig = buildRig({ splitter: 1, smart_splitter: 1, merger: 1, belt2: 10 });
  const { build } = rig;
  build.structures.insert({ id: 1, type: "foundation", x: 0, y: 3, z: 0, rot: 0 });
  const [a, b] = [-8, 8].map((x) => build.machines.add("storage", x, 0, 0, 30, null));
  a.y = b.y = 3;
  const { id } = build.belts.add({ from: a.id, to: b.id, fromPort: 1, toPort: 0 }, 11.22, 6, 2, "straight");
  const belt = build.belts.all.get(id)!;
  belt.items.push({ id: 31, item: "coal", d: 9 }, { id: 32, item: "coal", d: 3 });
  return { ...rig, belt, b };
}
for (const type of ["splitter", "smart_splitter", "merger"] as const)
  test(`${type} preserves Mk2 cargo and delivery`, () => {
    const { build, p, belt, b, sent } = line();
    build.handle(p, { t: "build_inline", type, beltId: belt.id, at: 0.5 });
    expect(sent.at(-1)).toMatchObject({ ok: true });
    const links = [...build.belts.all.values()];
    expect(links).toHaveLength(2);
    expect(links.every((l) => l.style === "straight" && l.tier === 2)).toBe(true);
    expect(links.map((l) => l.items.map((i) => i.id))).toEqual([[32], [31]]);
    for (let i = 0; i < 240; i++) build.belts.tick(0.05);
    expect(b.items.coal).toBe(2);
    expect(p.inventory[type]).toBe(0);
  });
test("occupied point rejects without splitting, losing cargo or charging", () => {
  const { build, p, belt } = line();
  build.machines.add("storage", 0, 0, 0, 30, null).y = 3;
  const before = structuredClone([p.inventory, belt]);
  build.handle(p, { t: "build_inline", type: "splitter", beltId: belt.id, at: 0.5 });
  expect([p.inventory, ...build.belts.all.values()]).toEqual(before);
  expect(build.machines.all.size).toBe(3);
});

test("concurrent attempts cannot charge twice or insert by an endpoint", () => {
  const { build, p, belt, sent } = line();
  for (const at of [NaN, 0.02, 0.98, 0.5, 0.5])
    build.handle(p, { t: "build_inline", type: "splitter", beltId: belt.id, at });
  expect(sent.flatMap((x) => (x.t === "precision_result" ? [x.ok] : []))).toEqual([false, false, false, true, false]);
  expect(build.belts.all.size).toBe(2);
  expect(p.inventory.splitter).toBe(0);
});
