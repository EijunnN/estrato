import { expect, test } from "bun:test";
import { buildRig } from "../../support/buildRig";

function hangar() {
  const rig = buildRig();
  const { build } = rig;
  const floor = { id: 1, type: "foundation" as const, x: 0, y: 3, z: 0, rot: 0 };
  build.structures.insert(floor);
  build.structures.insert({ ...floor, type: "wall", id: 2, z: 4 });
  build.structures.insert({ ...floor, type: "roof", id: 3, y: 7 });
  const [a, b] = [-3, 3].map((x) => build.machines.add("smelter", x, 0, 0, 30, null));
  a.y = b.y = 3;
  a.input.ferrite_ore = 2;
  const cable = build.machines.addCable(a.id, b.id, 3);
  const belt = build.belts.add({ from: a.id, to: b.id, fromPort: 1, toPort: 0 }, 4, 2);
  const targets = [
    { kind: "structure", id: 1 },
    { kind: "machine", id: a.id },
    { kind: "structure", id: 2 },
    { kind: "belt", id: belt.id },
    { kind: "machine", id: b.id },
    { kind: "cable", id: cable.id },
    { kind: "structure", id: 3 },
  ] as const;
  return { ...rig, targets };
}
test("unordered hangar dismantles connections once and foundations last", () => {
  const { build, p, sent, targets } = hangar();
  build.handle(p, { t: "mass_dismantle", targets: [...targets] });
  expect(p.inventory).toEqual({ smelter: 2, cable: 3, belt: 2, foundation: 1, wall: 1, roof: 1, ferrite_ore: 2 });
  expect(sent.map((m) => m.t)).toEqual([
    "uncable",
    "unbelt",
    "unmachine",
    "unmachine",
    "unstructure",
    "unstructure",
    "unstructure",
    "precision_result",
  ]);
  expect(sent.slice(4, 7)).toEqual([3, 2, 1].map((id) => ({ t: "unstructure", id })));
  expect(build.machines.all.size + build.structures.all.size).toBe(0);
});
test("external dependencies, full inventory and flying drones block the entire batch", () => {
  const { build, p, targets, sent } = hangar();
  const run = () => build.handle(p, { t: "mass_dismantle", targets: [...targets] });
  build.handle(p, { t: "mass_dismantle", targets: [targets[0]] });
  p.inventory.smelter = 998;
  run();
  expect(p.inventory).toEqual({ smelter: 998 });
  p.inventory = {};
  const port = build.machines.add("drone_port", 10, 0, 0, 0, null);
  port.hasDrone = true;
  const pos = { x: 10, y: 3, z: 0 };
  build.drones.load([{ id: port.id, target: 2, a: pos, b: pos, t: 1, dur: 3, cruise: 28, phase: "outbound" }]);
  build.handle(p, { t: "mass_dismantle", targets: [...targets, { kind: "machine", id: port.id }] });
  expect(sent.at(-1)).toMatchObject({ ok: false, reason: expect.stringContaining("vuelo") });
  expect(sent).toHaveLength(3);
  expect(build.structures.all.size).toBe(3);
  expect(build.belts.all.size).toBe(1);
  expect(p.inventory).toEqual({});
});

test("stale, duplicate, oversized and distant requests never pay out", () => {
  const { build, p, targets, sent } = hangar();
  const first = targets[0];
  for (const batch of [
    [first, first],
    [first, { ...first, id: 100 }],
    Array.from({ length: 41 }, (_, i) => ({ ...first, id: i + 1 })),
  ]) {
    build.handle(p, { t: "mass_dismantle", targets: batch });
  }
  p.state.x = 100;
  build.handle(p, { t: "mass_dismantle", targets: [...targets] });
  expect(sent).toHaveLength(4);
  expect(sent.every((m) => m.t === "precision_result" && !m.ok)).toBe(true);
  expect(build.structures.all.size).toBe(3);
  expect(p.inventory).toEqual({});
});
