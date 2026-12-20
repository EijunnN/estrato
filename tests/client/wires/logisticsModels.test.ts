import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CABLE_PORTS } from "../../../src/client/machines/machineLibrary";
import { MACHINES } from "../../../src/shared/data/machines";

const models = [
  "grav_coupler",
  "storage",
  "storage2",
  "storage3",
  "grav_anchor",
  "storage4",
  "smart_splitter",
  "lift",
  "grav_lift",
  "train_station",
  "gravity_field",
  "rail_pillar",
  "drone_port",
  "support",
  "pipe_support",
  "fluid_tank",
  "roboport",
  "merger",
] as const;
const scenes = await Promise.all(
  ["machines", "storage", "gravity"].map(
    async (name) =>
      (await new GLTFLoader().parseAsync(await Bun.file(`assets/machines/${name}.glb`).arrayBuffer(), "")).scene,
  ),
);
function mesh(name: string) {
  const obj = scenes.map((s) => s.getObjectByName(name)).find(Boolean);
  if (!(obj instanceof Mesh)) throw new Error(name);
  return obj;
}
function clearance(body: Mesh, pos: Vector3, yaw: number) {
  const dir = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const ray = new Raycaster(pos.clone().addScaledVector(dir, 20), dir.negate());
  return (ray.intersectObject(body)[0]?.distance ?? Infinity) - 20;
}
for (const id of models)
  test(`logistics interfaces: ${id}`, () => {
    const body = mesh(`${id}_body`);
    const cable = CABLE_PORTS[id];
    if (cable) {
      const pos = body.geometry.getAttribute("position");
      let gap = Infinity;
      const v = new Vector3();
      for (let i = 0; i < pos.count; i++) gap = Math.min(gap, v.fromBufferAttribute(pos, i).distanceTo(cable));
      expect(gap, id).toBeLessThan(0.085);
    }
    for (const p of MACHINES[id].ports) {
      const yaw = p.yaw ?? 0;
      for (const dx of [-0.25, 0, 0.25]) {
        const h = id === "drone_port" ? 0.115 : 0.223;
        const d = clearance(body, new Vector3(p.x + dx * Math.cos(yaw), p.y + h, p.z - dx * Math.sin(yaw)), yaw);
        expect(d, id).toBeGreaterThan(0.13);
        if (id !== "support") expect(d, id).toBeLessThan(0.64);
      }
    }
    const screen = scenes.map((s) => s.getObjectByName(`${id}_screen`)).find(Boolean);
    if (screen instanceof Mesh) {
      const points = screen.geometry.getAttribute("position");
      screen.geometry.computeBoundingBox();
      const mid = screen.geometry.boundingBox.getCenter(new Vector3());
      const yaw = id === "train_station" ? Math.PI / 2 : id === "fluid_tank" ? -0.5 : 0;
      for (let j = 0; j < points.count; j++) {
        const v = new Vector3().fromBufferAttribute(points, j).lerp(mid, 0.04);
        const depth = clearance(body, v, yaw);
        expect(depth, id).toBeGreaterThan(0.001);
        expect(depth, id).toBeLessThan(0.051);
      }
    }
  });
test("the train corridor is clear through both portals", () => {
  const station = mesh("train_station_body");
  for (let i = -6; i <= 6; i++)
    for (let y = 1.16; y < 5.7; y += 0.15) expect(clearance(station, new Vector3(i * 0.25, y, 0), 0)).toBe(Infinity);
});
test("the vault rotor can complete a full turn between its bearings", () => {
  const cage = mesh("storage4_rotor").geometry.getAttribute("position");
  let radius = 0,
    min = Infinity,
    max = -Infinity;
  for (let i = 0; i < cage.count; i++) {
    radius = Math.max(radius, Math.hypot(cage.getX(i), cage.getZ(i)));
    min = Math.min(min, cage.getY(i));
    max = Math.max(max, cage.getY(i));
  }
  const frame = mesh("storage4_body").geometry.getAttribute("position");
  for (let i = 0; i < frame.count; i++)
    if (frame.getY(i) >= min && frame.getY(i) <= max)
      expect(Math.hypot(frame.getX(i), frame.getZ(i))).toBeGreaterThan(radius);
});
