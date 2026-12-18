import { expect, test } from "bun:test";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { connections, rotateBlueprint } from "../../../src/shared/blueprints/transform";
import { t } from "../../../src/shared/i18n/t";
import { buildRig } from "../../support/buildRig";

function crossing() {
  const { build, p, sent } = buildRig({ belt: 100, belt2: 100 });
  function support(x: number, z: number, rot = 0, y = 6) {
    const m = build.machines.add("support", x, z, rot, 0, null);
    m.y = y;
    return m.id;
  }
  function lay(a: number, b: number, straight = false) {
    build.handle(p, {
      t: "belt",
      a,
      aPort: 1,
      b,
      bPort: 0,
      tier: straight ? 2 : 1,
      style: straight ? "straight" : undefined,
    });
  }
  lay(support(-9, 0, Math.PI / 2), support(9, 0, Math.PI / 2));
  expect(build.belts.all.size).toBe(1);
  return { build, p, sent, support, lay };
}
for (const straight of [true, false]) {
  test(`crossing is atomic, elevated crossing allowed, straight=${straight}`, () => {
    const { build, p, sent, support, lay } = crossing();
    const before = { ...p.inventory };
    const a = support(0, -8),
      b = support(0, 8);
    lay(a, b, straight);
    expect(sent.at(-1)).toMatchObject({ t: "belted", ok: false, reason: t("rules.beltCollision") });
    expect(p.inventory).toEqual(before);
    expect(build.belts.all.size).toBe(1);
    lay(support(2, -8, 0, 8), support(2, 8, 0, 8), straight);
    expect(build.belts.all.size).toBe(2);
  });
}
test("aligned runs can continue through the same support or travel side by side", () => {
  const { build, support, lay } = crossing();
  const mid = support(0, 2, Math.PI / 2);
  lay(support(-9, 2, Math.PI / 2), mid);
  lay(mid, support(9, 2, Math.PI / 2));
  expect(build.belts.all.size).toBe(3);
});

test("blueprint checks its own runs at every rotation and accepts a bridge", () => {
  const stand = (dx: number, dz: number, rot: number, dy = 0) => ({ dx, dy, dz, rot, type: "support" as const });
  for (const dy of [0, 2]) {
    const bp: Blueprint = {
      id: "test",
      name: "Crossing",
      author: "p",
      structures: [],
      pipes: [],
      cables: [],
      machines: [stand(-8, 0, 1), stand(8, 0, 1), stand(0, -8, 0, dy), stand(0, 8, 0, dy)],
      belts: [0, 2].map((from) => ({ from, to: from + 1, fromPort: 1, toPort: 0, tier: 1, style: "straight" })),
    };
    for (let rot = 0; rot < 4; rot++) {
      const { machines } = rotateBlueprint(bp, 0, 0, 0, rot);
      expect(connections(bp, machines, { height: () => 0 }).reason).toBe(dy ? undefined : t("rules.beltCollision"));
    }
  }
});
