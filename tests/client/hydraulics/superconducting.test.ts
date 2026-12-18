import { expect, test } from "bun:test";
import { Pipes } from "../../../src/client/pipes/Pipes";
import { gradeOf, pipeItem, pipeRadius } from "../../../src/shared/hydraulics/lines";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { buildRig } from "../../support/buildRig";

test("Mk.4 runs keep clearance over terrain and charge only superconducting segments", () => {
  const {
    build: { machines: m },
  } = buildRig();
  const a = m.add("pipe_support", 0, 0, 0, 0, null),
    b = m.add("pipe_support", 0, 16, 0, 0, null);
  const world = { height: (_: number, z: number) => Math.max(0, 2 - Math.abs(z - 8) * 0.45) };
  const check = checkPipe(world, a, b, [], { pipe4: 20 }, 0, undefined, "curve", 4);
  if (!check.ok) throw Error(check.reason);
  expect(Math.min(...check.path.points.map((p) => p.y - world.height(p.x, p.z)))).toBeGreaterThanOrEqual(0.749);
  expect(checkPipe(world, a, b, [], { pipe3: 20 }, 0, undefined, "curve", 4).ok).toBe(false);
  expect(pipeItem(gradeOf("pipe4"))).toBe("pipe4");
  expect(pipeRadius(4)).toBe(0.55);
});
test("elbows share a single junction and release the shell after removing the last branch", () => {
  const {
    build: { machines: m, pipes },
  } = buildRig();
  const view = new Pipes({ height: () => 0 }, (id) => m.all.get(id));
  const a = m.add("pipe_support", 0, 0, 0, 0, null);
  const lines = [-8, 8, 0].map((x) =>
    pipes.add(a.id, m.add("pipe_support", x, 4, 0, 0, null).id, 10, 5, "straight", 4),
  );
  view.set(lines);
  expect(view.group.children).toHaveLength(7);
  for (const { mesh } of view.laid.values()) {
    expect(mesh.geometry.groups).toHaveLength(2);
    expect(mesh.geometry.getAttribute("color").count).toBe(mesh.geometry.getAttribute("position").count);
    mesh.geometry.computeBoundingSphere();
    expect(Number.isFinite(mesh.geometry.boundingSphere?.radius)).toBe(true);
  }
  view.remove([lines[0]!.id]);
  expect(view.group.children).toHaveLength(5);
  view.remove(lines.map((l) => l.id));
  expect(view.group.children).toHaveLength(0);
});
