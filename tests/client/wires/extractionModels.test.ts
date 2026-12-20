import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CABLE_PORTS, MACHINE_PARTS } from "../../../src/client/machines/machineLibrary";
import { mountHardware } from "../../../src/client/machines/mounts/footings";
import { driveParts } from "../../../src/client/machines/shape/mills";
import { MACHINES, type MachineType } from "../../../src/shared/data/machines";

const groups: Record<string, MachineType[]> = {
  machines: [
    "accelerator",
    "containment",
    "gas_collector",
    "cryostat",
    "extractor",
    "deep_drill",
    "quantum_fab",
    "smelter",
    "manufacturer",
    "refinery",
  ],
  mills: [
    "excavator",
    "extractor2",
    "extractor3",
    "chip_fab",
    "foundry",
    "rolling_mill",
    "mixer",
    "concrete_plant",
    "press",
    "wire_mill",
    "crusher",
  ],
  gravity: ["graviton_synth", "field_forge"],
};
for (const [file, ids] of Object.entries(groups)) {
  test(`extraction: accessible belt tunnels, sockets and readable glass in ${file}`, async () => {
    const { scene } = await new GLTFLoader().parseAsync(
      await Bun.file(`assets/machines/${file}.glb`).arrayBuffer(),
      "",
    );
    for (const id of ids) {
      const body = scene.getObjectByName(MACHINE_PARTS[id][0]);
      if (!(body instanceof Mesh)) throw new Error(id);
      const position = body.geometry.getAttribute("position");
      let gap = Infinity;
      const v = new Vector3();
      for (let i = 0; i < position.count; i++)
        gap = Math.min(gap, v.fromBufferAttribute(position, i).distanceTo(CABLE_PORTS[id]!));
      expect(gap, id).toBeLessThan(0.12);
      const depth = (x: number, y: number, z: number, yaw: number) => {
        const dir = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const ray = new Raycaster(new Vector3(x, y, z).addScaledVector(dir, 8), dir.negate());
        const hit = ray.intersectObject(body)[0];
        if (!hit) throw new Error(`${id} missing face at ${x},${y},${z}`);
        return hit.distance - 8;
      };
      const m = MACHINES[id];
      if (!m.onDeposit && !m.onWater) {
        const feet = mountHardware(body.geometry, id, new Vector3(), 0, true, { height: () => 0 });
        expect(feet?.count, id).toBe(24);
        feet?.dispose();
      }
      for (const p of m.ports) {
        for (const dx of [-0.35, 0, 0.35]) {
          const yaw = p.yaw ?? 0;
          const d = depth(p.x + dx * Math.cos(yaw), p.y + 0.24, p.z - dx * Math.sin(yaw), yaw);
          expect(d, `${id} belt`).toBeGreaterThan(0.12);
          expect(d, `${id} belt`).toBeLessThan(0.61);
        }
      }
      const pipe = m.pipePort;
      if (pipe) expect(Math.abs(depth(pipe.x, pipe.y, pipe.z, pipe.yaw ?? 0)), `${id} flange`).toBeLessThan(0.04);
      const screen = scene.getObjectByName(`${id}_screen`);
      if (screen instanceof Mesh) {
        const glass = screen.geometry.getAttribute("position");
        const center = screen.geometry.boundingBox.getCenter(new Vector3());
        for (let j = 0; j < glass.count; j++) {
          v.fromBufferAttribute(glass, j).lerp(center, 0.05);
          expect(
            depth(v.x, v.y, v.z, id === "extractor" ? Math.PI : id === "smelter" ? -Math.PI / 2 : 0),
            `${id} screen`,
          ).toBeGreaterThan(0.001);
        }
      }
    }
  });
}

test("rolling mill: rolls counter-rotate at matching tangential speeds with clearance", () => {
  const upper = new Mesh();
  const lower = new Mesh();
  const meshes = new Map([
    ["rolling_mill_rotor", upper],
    ["rolling_mill_lower", lower],
  ]);
  driveParts("rolling_mill", meshes, 1.23, { working: true, powered: true, fill: 0.5, load: 1 });
  expect(upper.rotation.x).toBeLessThan(0);
  expect(upper.rotation.x * 0.34).toBeCloseTo(-lower.rotation.x * 0.33, 6);
  expect(upper.position.y - lower.position.y).toBeGreaterThan(0.67);
});
