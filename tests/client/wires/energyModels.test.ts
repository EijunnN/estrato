import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CABLE_PORTS, MACHINE_PARTS } from "../../../src/client/machines/machineLibrary";
import { MACHINES, type MachineType } from "../../../src/shared/data/machines";

const models: MachineType[] = [
  "pump",
  "generator",
  "turbine",
  "solar",
  "battery",
  "battery_bank",
  "geothermal",
  "fuel_gen",
  "gas_turbine",
  "combined",
  "reactor",
  "cooling_tower",
  "fusion",
  "annihilator",
  "beam_receiver",
  "pole",
  "power_tower",
  "transformer",
  "substation",
  "grid_socket",
  "power_switch",
  "breaker",
  "logic_sensor",
  "control_room",
  "hover_pad",
];

test("energy equipment lands wires on hardware and presents its ports and displays to the player", async () => {
  const pending = new Set(models);
  for (const library of [
    "machines/machines",
    "machines/grid",
    "machines/petro",
    "machines/gravity",
    "horizon/horizon",
  ]) {
    const { scene } = await new GLTFLoader().parseAsync(await Bun.file(`assets/${library}.glb`).arrayBuffer(), "");
    for (const id of models) {
      const body = scene.getObjectByName(MACHINE_PARTS[id][0]);
      if (!body) continue;
      if (!(body instanceof Mesh)) throw new Error(id);
      expect(pending.delete(id)).toBeTrue();
      const position = body.geometry.getAttribute("position");
      let distance = Infinity;
      const vertex = new Vector3();
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i);
        distance = Math.min(distance, vertex.distanceTo(CABLE_PORTS[id]!));
      }
      expect(distance, id).toBeLessThan(0.18);
      const offset = (x: number, y: number, z: number, yaw: number) => {
        const dir = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const ray = new Raycaster(new Vector3(x, y, z).addScaledVector(dir, 12), dir.negate());
        const hit = ray.intersectObject(body)[0];
        if (!hit) throw new Error(id);
        return 12 - hit.distance;
      };
      const m = MACHINES[id];
      for (const p of [...m.ports, ...(m.fluidPorts ?? (m.pipePort ? [m.pipePort] : []))]) {
        expect(Math.abs(offset(p.x, p.y, p.z, p.yaw ?? 0)), id).toBeLessThan(0.06);
      }
      const panel = scene.getObjectByName(`${id}_screen`);
      if (panel instanceof Mesh) {
        const { min, max } = panel.geometry.boundingBox;
        for (const u of [0.05, 0.5, 0.95])
          for (const v of [0.05, 0.5, 0.95]) {
            expect(offset(min.x + (max.x - min.x) * u, min.y + (max.y - min.y) * v, min.z, 0), id).toBeLessThan(0);
          }
      }
    }
  }
  expect([...pending]).toEqual([]);
});
