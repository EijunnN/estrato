import { expect, test } from "bun:test";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { decks } from "../../../src/client/petro/access/decks";
import { mountPanel } from "../../../src/client/petro/displays/tank";
import { standingTop } from "../../../src/client/player/collision";
import { MACHINES } from "../../../src/shared/data/machines";
import { cablePost } from "../../../src/shared/petro/layout";

const ids = [
  "booster",
  "booster2",
  "pipe_cross",
  "tank2",
  "unpackager",
  "fluid_splitter",
  "packager",
  "fuel_station",
  "fluid_dock",
  "tank3",
  "flow_meter",
  "pipe_rack",
  "tank4",
  "check_valve",
  "flow_valve",
] as const;
const { scene } = await new GLTFLoader().parseAsync(await Bun.file("assets/machines/petro.glb").arrayBuffer(), "");
function bodyOf(id: (typeof ids)[number]) {
  const body = scene.getObjectByName(`${id}_body`);
  if (!(body instanceof Mesh)) throw new Error(id);
  return body;
}

test("fluid connections land on clear bores and the three rack lanes stay open", () => {
  for (const id of ids) {
    const body = bodyOf(id);
    for (const p of MACHINES[id].fluidPorts ?? []) {
      const yaw = p.yaw ?? 0;
      const dir = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const depth = (dy: number) =>
        new Raycaster(new Vector3(p.x, p.y + dy, p.z).addScaledVector(dir, 20), dir.clone().negate()).intersectObject(
          body,
        )[0]?.distance ?? Infinity;
      if (id === "pipe_rack") {
        for (const h of [-0.21, 0, 0.21]) expect(depth(h)).toBe(Infinity);
        expect(depth(0.3)).toBeLessThan(20);
      } else {
        expect(depth(0) - 20, id).toBeGreaterThan(0.1);
        expect(Math.abs(depth(id === "tank4" ? 0.34 : 0.26) - 20), id).toBeLessThan(0.045);
      }
    }
    for (const port of MACHINES[id].ports) {
      const dir = new Vector3(0, 0, Math.sign(port.z));
      for (const dx of [-0.42, 0, 0.42]) {
        const origin = new Vector3(port.x + dx, port.y + 0.22, port.z).addScaledVector(dir, 8);
        const hit = new Raycaster(origin, dir.clone().negate()).intersectObject(body)[0];
        expect(hit?.distance, id).toBeGreaterThan(8.35);
      }
    }
    const c = cablePost(id);
    if (c) {
      const hit = new Raycaster(new Vector3(...c).add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0)).intersectObject(
        body,
      )[0];
      expect(hit?.distance, id).toBeCloseTo(1, 2);
    }
  }
});
test("tank status panels have solid backing and all four corners remain visible", () => {
  const mat = new MeshBasicMaterial();
  for (const id of ["tank2", "tank3", "tank4"] as const) {
    const panel = mountPanel(id, mat);
    for (const x of [-0.79, 0, 0.79])
      for (const y of [-0.39, 0, 0.39]) {
        const origin = panel.localToWorld(new Vector3(x, y, 20));
        const hit = new Raycaster(origin, panel.getWorldDirection(new Vector3()).negate()).intersectObject(
          bodyOf(id),
        )[0];
        expect(hit?.distance, id).toBeGreaterThan(20);
        expect(hit?.distance, id).toBeLessThan(20.05);
      }
  }
  mat.dispose();
});
test("terminal ladder joins the gallery to every elevated cap on a rotated installation", () => {
  const rot = 1.12;
  const parts = decks({ type: "tank4", x: 7, z: -4, rot }, 3);
  const ladder = parts.find((c) => c.ladder);
  if (!ladder) throw new Error("Missing ladder");
  expect(standingTop(parts, new Vector3(ladder.x, ladder.bottom, ladder.z))).toBeCloseTo(11);
  for (const [x, z] of [
    [-6, -1.68],
    [6, -1.68],
    [0, 8.075],
  ] as const)
    for (let i = 0; i <= 40; i++) {
      const a = (x * i) / 40,
        b = 3.8 + ((z - 3.8) * i) / 40;
      const pos = new Vector3(
        7 + a * Math.cos(rot) + b * Math.sin(rot),
        ladder.top,
        -4 + b * Math.cos(rot) - a * Math.sin(rot),
      );
      expect(standingTop(parts, pos)).toBeCloseTo(19.2);
    }
});
