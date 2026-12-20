import { expect, test } from "bun:test";
import { Mesh, Vector3 } from "three";
import { MACHINE_ANCHORS } from "../../src/client/machines/machineLibrary";
import { ASSEMBLER_PARTS, actuateArms } from "../../src/client/machines/shape/assembler";
import { boundsOf, readGlb } from "../support/glb";

test("assembler parts load once and the press meets the die at full travel", async () => {
  const cell = await readGlb("assets/machines/assembler.glb");
  const main = await readGlb("assets/machines/machines.glb");
  for (const name of [...ASSEMBLER_PARTS, "assembler_body_lod1"]) {
    expect(cell.nodes.filter((n) => n.name === name)).toHaveLength(1);
    expect(main.nodes.some((n) => n.name === name)).toBe(false);
  }
  const [min, max] = boundsOf(cell, "assembler_press");
  const die = MACHINE_ANCHORS.assemblerDie;
  expect(min[1]! - MACHINE_ANCHORS.assemblerStroke).toBeCloseTo(die.y, 4);
  expect((min[2]! + max[2]!) / 2).toBeCloseTo(die.z, 4);
});

test("assembler shoulders stay fixed and elbow shafts coincide throughout a cycle", async () => {
  const cell = await readGlb("assets/machines/assembler.glb");
  const [, max] = boundsOf(cell, "assembler_press");
  const clearance = max[0]! + 0.025;
  const parts = new Map<string, Mesh>(ASSEMBLER_PARTS.map((name) => [name, new Mesh()]));
  for (let i = 0; i <= 100; i++) {
    actuateArms(parts, i / 100, 1);
    for (const side of [-1, 1]) {
      const arm = side < 0 ? "assembler_left" : "assembler_right";
      const upper = parts.get(`${arm}_upper`)!;
      const fore = parts.get(`${arm}_fore`)!;
      upper.updateMatrix();
      fore.updateMatrix();
      const shoulder = new Vector3(side * 1.68, 1.483, 0.869);
      const elbow = new Vector3(side * 1.286, 2.314, 0.869);
      expect(shoulder.clone().applyMatrix4(upper.matrix).distanceTo(shoulder)).toBeLessThan(1e-6);
      expect(elbow.clone().applyMatrix4(upper.matrix).distanceTo(elbow.applyMatrix4(fore.matrix))).toBeLessThan(1e-6);
      const tip = new Vector3(side * 0.529, 1.747, 0.869).applyMatrix4(fore.matrix);
      expect(side * tip.x).toBeGreaterThan(clearance);
    }
  }
  actuateArms(parts, 0.15, 0);
  for (const mesh of parts.values()) {
    expect(mesh.position.length()).toBe(0);
    expect(Math.abs(mesh.rotation.z)).toBe(0);
  }
});
