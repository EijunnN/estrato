import { expect, test } from "bun:test";
import { Group, Mesh } from "three";
import { LabFx } from "../../../src/client/physics/LabFx";
import { LABS } from "../../../src/shared/physics/catalog";

test("science rotors use the exported pivots and discharge only during production", () => {
  for (const type of Object.keys(LABS)) {
    const group = new Group();
    const rotor = new Mesh();
    const fx = LabFx.for(
      type,
      (part) => {
        expect<string>(part).toBe(`${type}_rotor`);
        return rotor;
      },
      group,
    )!;
    const look = { working: true, powered: true, load: 1, fill: 0 };
    fx.apply(look, 0.1, 0.1, 1);
    expect(rotor.rotation.y).toBeGreaterThan(0);
    if (["accelerator", "containment", "quantum_fab"].includes(type)) {
      const field = group.children[0]!;
      const ray = field.children[0] ?? field;
      expect(ray.visible).toBeTrue();
      fx.apply({ ...look, working: false }, 0.1, 0.1, 1);
      expect(ray.visible).toBeFalse();
    }
    fx.dispose();
    expect(group.children).toHaveLength(0);
  }
});
