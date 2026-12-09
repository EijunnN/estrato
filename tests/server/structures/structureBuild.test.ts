import { expect, test } from "bun:test";
import type { StructureState } from "../../../src/shared/data/structures";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const world = new WorldGen(5); // buildRig's world
const H = Math.round(world.height(0, 0) * 4) / 4 + 1;
const results = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "structured" ? [m.ok ? "ok" : m.reason] : []));

/** A rig with two foundations side by side along X at height H (as if built), and kits to put on them. */
function floorRig() {
  const rig = buildRig({ foundation: 3, smelter: 1, storage: 1, belt: 10, wall: 2 });
  const pieces: StructureState[] = [
    { id: 1, type: "foundation", x: 0, y: H, z: 0, rot: 0 },
    { id: 2, type: "foundation", x: 8, y: H, z: 0, rot: 0 },
  ];
  rig.build.structures.load(
    pieces.map((s) => [s.id, s.type, s.x, s.y, s.z, 0]),
    3,
  );
  return rig;
}

test("machines built on foundations stand at the slab's top, and a belt joins two of them at that height", () => {
  const { build, p, sent } = floorRig();
  build.handle(p, { t: "build", item: "smelter", x: 0.2, z: -0.1, rot: 0, y: H });
  build.handle(p, { t: "build", item: "storage", x: 9.1, z: 0.3, rot: 0, y: H });
  const [sm, st] = [...build.machines.all.values()];
  expect([sm?.type, sm?.x, sm?.z, sm?.y]).toEqual(["smelter", 0, 0, H]);
  expect([st?.type, st?.x, st?.z, st?.y]).toEqual(["storage", 9, 0, H]);
  build.handle(p, { t: "belt", a: sm!.id, aPort: 1, b: st!.id, bPort: 0 });
  const belt = [...build.belts.all.values()][0];
  expect(sent.some((m) => m.t === "belted" && m.ok)).toBe(true);
  expect(belt?.length).toBeGreaterThan(3);
  expect(belt?.length).toBeLessThan(5); // straight across, at slab height + 0.9, not down to the ground and back
});

test("a foundation with a machine on it cannot be taken down; once clear it can, and gives the piece back", () => {
  const { build, p, sent } = floorRig();
  build.handle(p, { t: "build", item: "smelter", x: 0, z: 0, rot: 0, y: H });
  const sm = [...build.machines.all.values()][0]!;
  build.handle(p, { t: "unstructure", id: 1 });
  expect(results(sent)).toEqual(["Hay una máquina encima: desmóntala antes"]);
  build.handle(p, { t: "machine", id: sm.id, op: "dismantle" });
  build.handle(p, { t: "unstructure", id: 1 });
  expect(results(sent).at(-1)).toBe("ok");
  expect(build.structures.all.has(1)).toBe(false);
  expect(p.inventory.foundation).toBe(4);
  expect(sent.some((m) => m.t === "unstructure" && m.id === 1)).toBe(true);
});

test("pieces are paid for and snapped by the server; a wall on a foundation's edge holds the foundation", () => {
  const { build, p, sent } = floorRig();
  build.handle(p, { t: "structure", type: "foundation", x: 16.5, y: H, z: 1, rot: 0 });
  build.handle(p, { t: "structure", type: "wall", x: 4.2, y: H + 2, z: 0.4, rot: 0 });
  expect(results(sent)).toEqual(["ok", "ok"]);
  const placed = sent.flatMap((m) => (m.t === "structures" ? m.list : []));
  expect(placed.map((s) => [s.type, s.x, s.y, s.z])).toEqual([
    ["foundation", 16, H, 0],
    ["wall", 4, H, 0],
  ]);
  expect([p.inventory.foundation, p.inventory.wall]).toEqual([2, 1]);
  build.handle(p, { t: "unstructure", id: 1 });
  expect(results(sent).at(-1)).toBe("Hay un muro encima");
  build.handle(p, { t: "structure", type: "ramp", x: 0, y: H, z: 9, rot: 0 });
  expect(results(sent).at(-1)).toBe("No te quedan piezas de rampa");
});
