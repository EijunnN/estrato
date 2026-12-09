import { expect, test } from "bun:test";
import type { ServerPlayer } from "../../../src/server/state/players";
import { STRUCTURE, type StructureState, type StructureType } from "../../../src/shared/data/structures";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { snapStructure } from "../../../src/shared/rules/structures";
import { type Aim, planRow, rowAims } from "../../../src/shared/structures/zoop";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const world = new WorldGen(5); // buildRig's world
const H = Math.round(world.height(0, 0) * 4) / 4 + 1;
const results = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "structured" ? [m.ok ? "ok" : m.reason] : []));
const batches = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "structures" ? [m.list] : []));

/** Where the row's first piece snaps for an aim, as the client anchors it. */
function anchor(type: StructureType, aim: Aim, structures: StructureState[] = []): Aim {
  const at = snapStructure(world, { type, ...aim, from: { x: 0, z: 0 }, structures, machines: [] });
  expect(at.ok).toBe(true);
  return { x: at.x, y: at.y, z: at.z, rot: at.rot };
}

function rig(inventory: ServerPlayer["inventory"], pieces: StructureState[] = []) {
  const r = buildRig(inventory);
  r.build.structures.load(
    pieces.map((s) => [s.id, s.type, s.x, s.y, s.z, 0]),
    pieces.length + 1,
  );
  return r;
}

test("a row of foundations goes down at once along the dominant axis and costs exactly one piece each", () => {
  const { build, p, sent } = rig({ foundation: 8 });
  const a = anchor("foundation", { x: 0, y: H, z: 0, rot: 0 });
  const aims = rowAims("foundation", a, { x: a.x + 41, y: a.y, z: a.z - 3 }, false);
  expect(aims.length).toBe(6);
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims });
  expect(results(sent)).toEqual(["ok"]);
  const [list] = batches(sent);
  expect(list?.map((s) => [s.x - a.x, s.y, s.z - a.z])).toEqual(
    [0, 1, 2, 3, 4, 5].map((k) => [k * STRUCTURE.GRID, a.y, 0]),
  );
  expect(batches(sent).length).toBe(1); // one broadcast for the whole row
  expect(p.inventory.foundation).toBe(2);
});

test("ramps chain up their slope (or down it) and walls run along a foundation edge or stack up", () => {
  const floor: StructureState[] = [
    { id: 1, type: "foundation", x: 0, y: H, z: 0, rot: 0 },
    { id: 2, type: "foundation", x: 8, y: H, z: 0, rot: 0 },
  ];
  const { build, p, sent } = rig({ ramp: 3, wall: 5 }, floor);
  const r = anchor("ramp", { x: 16, y: H + 1, z: 0, rot: Math.PI / 2 }, floor);
  const ramps = rowAims("ramp", r, { x: r.x + 17, y: r.y, z: r.z }, false);
  build.handle(p, { t: "structure_zoop", type: "ramp", pieces: ramps });
  const w = anchor("wall", { x: 0, y: H + 2, z: -4, rot: 0 }, floor);
  build.handle(p, { t: "structure_zoop", type: "wall", pieces: rowAims("wall", w, { x: 9, y: H, z: -4 }, false) });
  build.handle(p, { t: "structure_zoop", type: "wall", pieces: rowAims("wall", w, { x: 0, y: H + 9, z: -4 }, true) });
  expect(results(sent)).toEqual(["ok", "ok", "ok"]);
  const [up, along, stack] = batches(sent);
  expect(up?.map((s) => [s.x - r.x, s.y - r.y])).toEqual([0, 1, 2].map((k) => [k * 8, k * STRUCTURE.RISE]));
  expect(along?.map((s) => [s.x, s.y, s.z])).toEqual([
    [0, H, -4],
    [8, H, -4],
  ]);
  expect(stack?.map((s) => s.y - H)).toEqual([1, 2, 3].map((k) => k * STRUCTURE.FLOOR)); // on the row's first wall
  expect([p.inventory.ramp, p.inventory.wall]).toEqual([0, 0]);
});

test("short of material: the plan stops where the stock runs out and the server places nothing", () => {
  const { build, p, sent } = rig({ foundation: 3 });
  const a = anchor("foundation", { x: 0, y: H, z: 0, rot: 0 });
  const aims = rowAims("foundation", a, { x: a.x + 40, y: a.y, z: a.z }, false);
  const plan = planRow(world, {
    type: "foundation",
    aims,
    from: p.state,
    structures: [],
    machines: [],
    inventory: p.inventory,
  });
  expect([plan.ok, plan.pieces.map((x) => (x.at.ok ? "ok" : x.at.reason))]).toEqual([
    3,
    ["ok", "ok", "ok", "Sin material", "Sin material", "Sin material"],
  ]);
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims });
  expect(results(sent)).toEqual(["Sin material"]);
  expect([batches(sent).length, p.inventory.foundation, build.structures.all.size]).toEqual([0, 3, 0]);
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims.slice(0, plan.ok) });
  expect([results(sent).at(-1), p.inventory.foundation, build.structures.all.size]).toEqual(["ok", 0, 3]);
});

test("something in the way blocks the row from that piece on, and the whole row is refused", () => {
  const { build, p, sent } = rig({ foundation: 10, smelter: 1 });
  const a = anchor("foundation", { x: 0, y: H, z: 0, rot: 0 });
  const aims = rowAims("foundation", a, { x: a.x + 40, y: a.y, z: a.z }, false);
  build.handle(p, { t: "build", item: "smelter", x: a.x + 16, z: a.z, rot: 0 });
  expect(build.machines.all.size).toBe(1);
  const machines = [...build.machines.all.values()];
  const plan = planRow(world, {
    type: "foundation",
    aims,
    from: p.state,
    structures: [],
    machines,
    inventory: p.inventory,
  });
  expect(plan.ok).toBe(2);
  expect(plan.pieces.slice(2).every((x) => !x.at.ok)).toBe(true);
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims });
  expect(results(sent).at(-1)).toBe("Hay una máquina en medio");
  expect([build.structures.all.size, p.inventory.foundation]).toEqual([0, 10]);
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: [] });
  expect(results(sent).at(-1)).toBe("Fila no válida");
});

test("the player can stand anywhere along the row (walking it), but some piece must be within reach", () => {
  const a = anchor("foundation", { x: 0, y: H, z: 0, rot: 0 });
  const aims = rowAims("foundation", a, { x: a.x + 56, y: a.y, z: a.z }, false);
  const plan = (x: number) =>
    planRow(world, {
      type: "foundation",
      aims,
      from: { x, z: 0 },
      structures: [],
      machines: [],
      inventory: { foundation: 10 },
    });
  expect([aims.length, plan(a.x + 50).ok]).toEqual([8, 8]); // at the far end: the first piece is 50 m back
  const first = plan(a.x + 90).pieces[0]?.at;
  expect(first && !first.ok ? first.reason : null).toBe("Demasiado lejos");
  const { build, p, sent } = rig({ foundation: 8 });
  p.state.x = a.x + 52;
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims });
  expect([results(sent), build.structures.all.size]).toEqual([["ok"], 8]);
});

test("a forged row with gaps between its pieces is refused from the first gap", () => {
  const a = anchor("foundation", { x: 0, y: H, z: 0, rot: 0 });
  const aims = [0, 1, 3, 4].map((k) => ({ ...a, x: a.x + k * STRUCTURE.GRID })); // a 16 m jump after the 2nd piece
  const plan = planRow(world, {
    type: "foundation",
    aims,
    from: { x: a.x, z: 0 },
    structures: [],
    machines: [],
    inventory: { foundation: 10 },
  });
  expect([plan.ok, plan.pieces.map((x) => (x.at.ok ? "ok" : x.at.reason))]).toEqual([
    2,
    ["ok", "ok", "Fila no contigua", "Fila no contigua"],
  ]);
  const { build, p, sent } = rig({ foundation: 10 });
  build.handle(p, { t: "structure_zoop", type: "foundation", pieces: aims });
  expect([results(sent), build.structures.all.size, p.inventory.foundation]).toEqual([["Fila no contigua"], 0, 10]);
});
