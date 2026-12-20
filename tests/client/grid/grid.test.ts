import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { conduit } from "../../../src/client/grid/conduit";
import { gridFace } from "../../../src/client/grid/panel";
import { controlRoom } from "../../../src/client/grid/room";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import type { StructureState } from "../../../src/shared/data/structures";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { checkWire } from "../../../src/shared/rules/wiring";
import { WorldGen } from "../../../src/shared/world/worldgen";

const deck: StructureState = { id: 1, type: "foundation", x: 0, y: 0, z: 0, rot: 0 };
const wall: StructureState = { ...deck, id: 2, type: "wall", z: 4 };
test("hidden wiring follows the wall, then the deck and finally falls back to a suspended cable", () => {
  const a = new Vector3(-2, 0.31, 3.5),
    b = new Vector3(2, 0.31, 3.5);
  expect(conduit(a, b, [], 0.03)).toBeUndefined();
  const floor = conduit(a, b, [deck], 0.03);
  if (!(floor instanceof Float64Array)) throw Error("missing channel");
  expect(floor[10]).toBeCloseTo(0.008);
  for (const end of [b, new Vector3(-2, 4.31, 3.5)]) {
    const run = conduit(a, end, [deck, wall], 0.03);
    if (!run || run instanceof Float64Array) throw Error("missing wall");
    run.geometry.computeBoundingBox();
    expect(run.geometry.boundingBox?.max.z).toBeGreaterThan(3.75);
    expect(run.geometry.attributes.position?.array.every(Number.isFinite)).toBeTrue();
    run.geometry.dispose();
  }
});
test("vertical runs pay for height and respect maximum span", () => {
  const a = { ...deck, type: "grid_socket" as const };
  const wire = (y: number) => checkWire(a, { ...a, id: 2, y }, [], { cable: 20 });
  expect(wire(12).cost).toBe(3);
  expect(wire(32).ok).toBeFalse();
});
test("control room has a clear central aisle and a live load and cuts display", () => {
  const sim = new MachineSim();
  const room = sim.add("control_room", 0, 0, 0, 0, null);
  const parts = controlRoom(room, 0);
  expect(parts.filter((p) => p.bottom < 2 && p.top > 0.48 && Math.abs(p.x) < 0.5 && p.z >= 0)).toHaveLength(0);
  room.meter = { kw: 240, requested: 315, branches: 4, cut: 1 };
  expect(gridFace(room)).toMatchObject({ tone: "warn", big: "315 kW", side: "240 kW", bar: 1 });
  expect(gridFace(room).rows?.[1]?.[1]).toBe("1 / 4");
});

test("junctions snap half a metre from walls, geothermal plants require separate natural sites", () => {
  const w = new WorldGen(7);
  const base = { from: { x: 0, z: 0, y: 0 }, x: 0, z: 3.74, rot: 0, structures: [deck, wall], machines: [] };
  expect(checkPlacement(w, { ...base, type: "grid_socket" })).toMatchObject({ ok: true, z: 3.5 });
  expect(checkPlacement(w, { ...base, structures: [], type: "grid_socket" }).ok).toBeFalse();
  expect(checkPlacement(w, { ...base, z: 0, type: "geothermal" }).ok).toBeFalse();
  expect(
    checkPlacement(w, {
      ...base,
      structures: [],
      type: "geothermal",
      machines: [{ type: "geothermal", x: 70, z: 0, node: null }],
    }).ok,
  ).toBeFalse();
});
