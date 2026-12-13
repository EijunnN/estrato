import { expect, test } from "bun:test";
import { Group, Mesh, MeshBasicMaterial } from "three";
import { LabFx } from "../../../src/client/physics/LabFx";
import { REST } from "../../../src/client/physics/PlantFx";
import { plantReadout } from "../../../src/client/physics/plantPanel";
import { blankMachine } from "../../../src/server/machines/consumers";
import { type Plant, powerText } from "../../../src/shared/physics/energy";

const OFF = { working: false, powered: false, load: 0, fill: 0 };
const run = (fx: LabFx, look: typeof OFF, seconds: number, from = 0) => {
  for (let t = 0; t < seconds; t += 0.05) fx.apply(look, 0.05, from + t, 0);
};
function rig(type: Plant, hologram = false) {
  const group = new Group();
  const rotor = new Mesh();
  group.add(rotor);
  const fx = LabFx.for(type, () => rotor, group, hologram ? new MeshBasicMaterial() : undefined)!;
  return { group, rotor, fx };
}

test("fusion: no plasma without fuel, and it turns faster the more load it carries", () => {
  const { group, rotor, fx } = rig("fusion");
  run(fx, OFF, 1);
  expect([rotor.visible, rotor.rotation.y]).toEqual([false, 0]);
  run(fx, { ...OFF, powered: true }, 4); // fuelled, no demand: a slow idle plasma
  expect(rotor.visible).toBeTrue();
  const idle = rotor.rotation.y;
  expect(idle).toBeGreaterThan(0);
  run(fx, { ...OFF, powered: true, working: true, load: 0.2 }, 2, 4);
  const low = rotor.rotation.y - idle;
  const mid = rotor.rotation.y;
  run(fx, { ...OFF, powered: true, working: true, load: 1 }, 2, 6);
  expect(rotor.rotation.y - mid).toBeGreaterThan(low * 2);
  run(fx, OFF, 6, 8);
  expect(rotor.visible).toBeFalse(); // fuel gone: the raceway goes dark
  expect(group.children.length).toBeGreaterThan(1);
  fx.dispose();
  expect(group.children).toEqual([rotor]);
});

test("antimatter: the core rests when dead, floats when fuelled, and sparks only under load", () => {
  const { group, rotor, fx } = rig("annihilator");
  run(fx, OFF, 1);
  expect(rotor.position.y).toBeCloseTo(REST, 3);
  const sparks = rotor.children.filter((c) => c.type === "Line");
  expect(sparks).toHaveLength(2);
  run(fx, { ...OFF, powered: true }, 6);
  expect(Math.abs(rotor.position.y)).toBeLessThan(0.1);
  expect(sparks.some((s) => s.visible)).toBeFalse(); // floating, but giving no power
  let seen = 0;
  for (let t = 6; t < 16; t += 0.05) {
    fx.apply({ ...OFF, powered: true, working: true, load: 1 }, 0.05, t, 0);
    if (sparks.some((s) => s.visible)) seen++;
  }
  expect(seen).toBeGreaterThan(3);
  expect(seen).toBeLessThan(160); // discrete discharges, not a constant glare
  fx.dispose();
  expect([group.children, rotor.children]).toEqual([[rotor], []]);
});

test("holograms and ghosts get the model at rest, with no effect nodes", () => {
  for (const type of ["fusion", "annihilator"] as const) {
    const { group, rotor, fx } = rig(type, true);
    run(fx, { ...OFF, powered: true, working: true, load: 1 }, 1);
    expect([group.children.length, rotor.children.length, rotor.rotation.y, rotor.visible]).toEqual([1, 0, 0, true]);
  }
});

test("the panel's readout: megawatts, and autonomy from fuel or from water when none arrives", () => {
  expect([powerText(7200, 12000), powerText(36000, 36000), powerText(131.6, 240)]).toEqual([
    "7.2 / 12 MW",
    "36.0 / 36 MW",
    "132 / 240 kW",
  ]);
  const m = {
    ...blankMachine({ type: "fusion", id: 1, x: 0, z: 0, rot: 0, hue: 0, node: null }),
    working: true,
    load: 0.5,
  };
  Object.assign(m, { fuel: { fusion_cell: 1 }, burn: 360, water: 40 });
  const fed = plantReadout(m, "fusion", 4);
  expect([fed.kw, fed.water, fed.fuelLeft, fed.waterLeft]).toEqual([6000, 2, 300, Infinity]);
  expect(plantReadout(m, "fusion", 0).left).toBe(20); // 40 L at 2 L/s: the water runs out first
  expect(plantReadout({ ...m, working: false }, "fusion", 0)).toMatchObject({ kw: 0, water: 0, left: Infinity });
});
