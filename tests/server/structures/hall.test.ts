import { expect, test } from "bun:test";
import { pieceSpan, pieceTop, type StructureState, type StructureType } from "../../../src/shared/data/structures";
import { machineInPiece, restsOn, snapStructure } from "../../../src/shared/rules/structures";
import { planRow, rowAims, ZOOP_MAX } from "../../../src/shared/structures/zoop";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const world = new WorldGen(5);
const floor: StructureState = { type: "foundation", id: 1, x: 0, y: 2, z: 0, rot: 0 };
const base = [0, 8, 16].map((x, i) => ({ ...floor, x, id: i + 1 }));
const aim = (type: StructureType, structures: StructureState[], x: number, y: number, z: number, rot = 0) =>
  snapStructure(world, { type, structures, machines: [], x, y, z, rot, from: { x, z }, felled: () => true });
const row = (
  type: StructureType,
  structures: StructureState[],
  x: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
) => {
  const first = aim(type, structures, x, 2, z);
  if (!first.ok) throw new Error(first.reason);
  const aims = rowAims(type, first, { x: x + dx, y: first.y + dy, z: z + dz }, dy > 0);
  return planRow(world, {
    type,
    structures,
    aims,
    machines: [],
    from: { x, z },
    felled: () => true,
    inventory: { [type]: 10 },
  });
};

test("service walls stack, carry a floor, and form rows along the deck edge", () => {
  for (const type of ["belt_wall", "pipe_wall"] as const) {
    const at = aim(type, base, 0, 3, -4);
    expect(at).toMatchObject({ ok: true, x: 0, y: 2, z: -4 });
    const wall = { ...at, type, id: 7 };
    expect(aim(type, [wall], 0, 7, -4)).toMatchObject({ ok: true, y: 6 });
    expect(aim("foundation", [floor, wall], 0, 6, 0)).toMatchObject({ ok: true, y: 6 });
    expect(row(type, base, 0, -4, 16, 0, 0).ok).toBe(3);
    expect(machineInPiece(wall, { type: "storage", x: 0, z: -4, y: 2 }, 0)).toBe(true);
  }
});

test("columns snap to corners and edge centres, stack, and preserve the floor lattice above the cap", () => {
  for (const [x, z] of [
    [-4, -4],
    [-4, 4],
    [4, -4],
    [4, 4],
    [0, 4],
    [4, 0],
  ] as const) {
    const at = aim("pillar", base, x, 2, z);
    expect(at).toMatchObject({ ok: true, x, y: 2, z });
    const column: StructureState = { ...at, type: "pillar", id: 50 };
    expect(pieceTop(column, x, z)).toBeNull();
    expect(aim("pillar", [floor, column], x, 8, z)).toMatchObject({ ok: true, x, y: 6, z });
    expect(machineInPiece(column, { type: "support", x, z, y: 2 }, 0)).toBe(true);
    for (const type of ["foundation", "roof", "skylight_roof"] as const) {
      expect(aim(type, [floor, column], x, 6, z)).toMatchObject({ ok: true, x: 0, y: 6, z: 0 });
      expect(aim(type, [floor, column], 0, 6, 0)).toMatchObject({ ok: true, x: 0, y: 6, z: 0 });
    }
  }
  expect(row("pillar", base, 0, 4, 16, 0, 0).ok).toBe(3);
  const up = row("pillar", base, 4, 4, 0, 8, 0);
  expect(up.ok).toBe(3);
  expect(up.pieces.map((p) => p.at.y)).toEqual([2, 6, 10]);
});

test("flat roofs snap to adjoining decks, support walls and chain on the ground up to the Zoop cap", () => {
  for (const type of ["roof", "skylight_roof"] as const) {
    const solo = aim(type, [], 0, 2, 0);
    expect(solo.ok).toBe(true);
    const deck = { ...floor, type };
    expect(pieceSpan(deck)).toEqual([1.5, 2]);
    expect(aim("belt_wall", [deck], 0, 3, 4)).toMatchObject({ ok: true, x: 0, y: 2, z: 4 });
    expect(aim(type, [deck], 0, 2, 8)).toMatchObject({ ok: true, x: 0, y: 2, z: 8 });
    const run = row(type, [floor], 8, 0, 16, 0, 0);
    expect(run.ok).toBe(3);
    expect(run.pieces.map((p) => p.at.x)).toEqual([8, 16, 24]);
    expect(rowAims(type, deck, { x: 180, y: 0, z: 0 }, false)).toHaveLength(ZOOP_MAX);
  }
});

test("stairs rise continuously from a landing or walkway and chain uphill", () => {
  for (const type of ["foundation", "walkway"] as const) {
    const landing = { ...floor, type };
    const run = row("stairs", [landing], 0, 8, 0, 0, 16);
    expect(run.ok).toBe(3);
    expect(run.pieces.map((p) => [p.at.z, p.at.y])).toEqual([
      [8, 2],
      [16, 6],
      [24, 10],
    ]);
    const stair: StructureState = { ...run.pieces[0]!.at, id: 2, type: "stairs" };
    expect(restsOn(stair, landing)).toBe(true);
    expect([4, 8, 12].map((z) => pieceTop(stair, 0, z))).toEqual([2, 4, 6]);
    expect(pieceTop(stair, 1.51, 8)).toBeNull();
    expect(aim("roof", [stair], 0, 6, 16)).toMatchObject({ ok: true, y: 6, z: 16 });
  }
  const post: StructureState = { ...floor, type: "pillar", id: 9, z: 4 };
  expect(aim("stairs", [floor, post], 0, 2, 8).ok).toBe(false);
  expect(aim("stairs", [floor, { ...post, x: 4 }], 0, 2, 8).ok).toBe(true);
  expect(aim("stairs", [], 0, 2, 0).ok).toBe(false);
  expect(aim("stairs", base, 8, 2, 0, Math.PI / 2)).toMatchObject({ ok: true, rot: Math.PI / 2 });
});

test("either roof keeps its last support but allows removal of a redundant one and of machines below", () => {
  for (const type of ["roof", "skylight_roof"] as const) {
    const { build, p } = buildRig({ belt: 2 });
    const s = build.structures;
    s.load(
      [
        [1, "foundation", 0, 2, 0, 0],
        [2, "pipe_wall", 0, 2, -4, 0],
        [3, "pillar", 4, 2, 4, 0],
        [4, type, 0, 6, 0, 0],
      ],
      5,
    );
    const machine = build.machines.add("support", 0, 0, 0, 0, null);
    machine.y = 2;
    expect(s.dismantle(p, 2)).toBeNull();
    expect(s.dismantle(p, 3)).toContain("encima");
    build.handle(p, { t: "machine", id: machine.id, op: "dismantle" });
    expect(build.machines.all.has(machine.id)).toBe(false);
    const upper = build.machines.add("support", 0, 0, 0, 0, null);
    upper.y = 6;
    expect(s.dismantle(p, 4)).toContain("máquina");
    build.handle(p, { t: "machine", id: upper.id, op: "dismantle" });
    expect(s.dismantle(p, 4)).toBeNull();
    expect(s.dismantle(p, 3)).toBeNull();
    expect(p.inventory[type]).toBe(1);
  }
});
