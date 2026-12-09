import { expect, test } from "bun:test";
import { WORLD } from "../../../src/shared/data/constants";
import { pieceTop, type StructureState, type StructureType } from "../../../src/shared/data/structures";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { snapStructure } from "../../../src/shared/rules/structures";
import { WorldGen } from "../../../src/shared/world/worldgen";

const world = new WorldGen(5);
const H = Math.round(world.height(0, 0) * 4) / 4 + 0.25;
const F: StructureState = { id: 1, type: "foundation", x: 0, y: H, z: 0, rot: 0 };
let next = 2;

/** Where a piece aimed at (x, y, z) snaps among `list` (trees ignored: they are all "felled"). */
const snap = (type: StructureType, list: StructureState[], x: number, y: number, z: number, rot = 0) =>
  snapStructure(world, { type, x, y, z, rot, from: { x, z }, structures: list, machines: [], felled: () => true });
const add = (list: StructureState[], type: StructureType, at: ReturnType<typeof snap>) => {
  if (!at.ok) throw new Error(at.reason);
  const s: StructureState = { id: next++, type, x: at.x, y: at.y, z: at.z, rot: at.rot };
  list.push(s);
  return s;
};

test("a foundation aimed near another snaps flush onto its 8 m grid; ramps chain up 2 m each, or come down to it", () => {
  const beside = snap("foundation", [F], 9.3, H - 0.6, 1.4);
  expect(beside).toMatchObject({ ok: true, x: 8, y: H, z: 0 });
  const list = [F];
  const r1 = add(list, "ramp", snap("ramp", list, 0.8, H, 9.2)); // climbs +Z, away from F
  expect([r1.x, r1.y, r1.z]).toEqual([0, H, 8]);
  const r2 = add(list, "ramp", snap("ramp", list, 0.4, H + 2, 17));
  expect([r2.x, r2.y, r2.z]).toEqual([0, H + 2, 16]);
  expect(pieceTop(r2, 0, 19.99)).toBeCloseTo(H + 4, 2); // two ramps: one floor
  const down = snap("ramp", [F], 0.5, H - 1, -9); // climbs +Z toward F: its top meets F's edge
  expect(down).toMatchObject({ ok: true, x: 0, y: H - 2, z: -8 });
  expect(snap("foundation", [F], 0.5, H, 0.5)).toMatchObject({ ok: false }); // its own cell is taken
});

test("walls snap onto a foundation's edge and stack 4 m up; a foundation on top of a wall makes the next floor", () => {
  const list = [F];
  const wall = add(list, "wall", snap("wall", list, 4.3, H + 1.5, 0.7));
  expect([wall.x, wall.y, wall.z]).toEqual([4, H, 0]);
  expect(Math.abs(Math.sin(wall.rot))).toBeCloseTo(1, 5); // runs along Z, on the +X edge
  const upper = add(list, "wall", snap("wall", list, 4, H + 6, 0.3));
  expect([upper.x, upper.y, upper.z]).toEqual([4, H + 4, 0]);
  expect(snap("foundation", list, 7, H + 4, 1)).toMatchObject({ ok: true, x: 8, y: H + 4, z: 0 });
  expect(snap("wall", [], 30, H, 30)).toMatchObject({
    ok: false,
    reason: "Los muros van sobre el borde de un cimiento",
  });
});

/** A spot with deep water, and one where the ground is too steep for a machine of its own. */
function find(test: (x: number, z: number) => boolean): { x: number; z: number } {
  for (let r = 20; r < 900; r += 6)
    for (let a = 0; a < 64; a++) {
      const x = Math.round(Math.cos((a / 64) * Math.PI * 2) * r);
      const z = Math.round(Math.sin((a / 64) * Math.PI * 2) * r);
      if (test(x, z)) return { x, z };
    }
  throw new Error("no such spot");
}

test("machines stand on foundations at the slab's height, even over a lake or on a slope they could not take", () => {
  const storage = (x: number, z: number, structures: StructureState[], aimY?: number) =>
    checkPlacement(world, { type: "storage", x, z, from: { x, z }, machines: [], structures, aimY, rot: 0.7 });
  const lake = find((x, z) => world.height(x, z) < WORLD.SEA_LEVEL - 2);
  expect(storage(lake.x, lake.z, [])).toMatchObject({ ok: false });
  const pier = add([], "foundation", snap("foundation", [], lake.x, WORLD.SEA_LEVEL, lake.z));
  const onPier = storage(pier.x + 0.4, pier.z - 0.3, [pier], pier.y);
  expect(onPier).toMatchObject({ ok: true, y: pier.y, rot: Math.PI / 4 });
  const steep = find((x, z) => {
    const p = storage(x, z, []);
    return !p.ok && p.reason === "Terreno demasiado inclinado";
  });
  const pad: StructureState = {
    id: 99,
    type: "foundation",
    x: steep.x,
    y: world.height(steep.x, steep.z) + 1,
    z: steep.z,
    rot: 0,
  };
  expect(storage(steep.x, steep.z, [pad], pad.y)).toMatchObject({ ok: true, y: pad.y });
  expect(storage(steep.x + 3.5, steep.z, [pad], pad.y)).toMatchObject({ ok: false, reason: "No cabe en el cimiento" });
});
