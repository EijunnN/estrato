import { expect, test } from "bun:test";
import { Mesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { growPipeHub } from "../../../src/client/pipes/pipeHub";

test("the enlarged pipe joint keeps unit normals on the actual packed support mesh", async () => {
  const data = await Bun.file("assets/machines/machines.glb").arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  const mesh = scene.getObjectByName("pipe_support_body");
  if (!(mesh instanceof Mesh)) throw new Error("Missing pipe support");
  const source = mesh.geometry;
  const original = source.getAttribute("normal");
  const hub = growPipeHub(source);
  const normals = hub.getAttribute("normal");
  expect(normals.count).toBe(original.count);
  const direction = new Vector3();
  let invalid = 0;
  for (let i = 0; i < normals.count; i++) {
    const length = direction.fromBufferAttribute(normals, i).length();
    if (!Number.isFinite(length) || Math.abs(length - 1) > 0.001) invalid++;
  }
  expect(invalid).toBe(0);
  expect(source.getAttribute("normal")).toBe(original);
  hub.dispose();
});
