import { expect, test } from "bun:test";
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { Districts } from "../../../src/client/machines/lod/Districts";
import { Pipes } from "../../../src/client/pipes/Pipes";
import { petroRig } from "../../support/petro/rig";

test("distant pipes share a batch, refresh with flow and release it on approach or removal", () => {
  const r = petroRig();
  const pairs = [0, 5].map((x) => {
    const a = r.put("pipe_support"),
      b = r.put("pipe_support");
    a.x = b.x = x;
    a.z = 0;
    b.z = 16;
    return r.pipe(a, b, undefined, undefined, 3);
  });
  const eye = new Vector3(150, 0, 8);
  const pipes = new Pipes({ height: () => 0 }, (id) => r.build.machines.all.get(id), eye);
  pipes.set(pairs);
  pipes.update(0.1);
  expect(pipes.group.children).toHaveLength(1);
  const batch = pipes.group.children[0];
  if (!(batch instanceof InstancedMesh)) throw Error("missing LOD");
  const version = batch.instanceColor!.version;
  pipes.set(pairs.map((p) => ({ ...p, flow: 1, fluid: "gas" })));
  pipes.update(0.1);
  expect(batch.instanceColor!.version).toBeGreaterThan(version);
  pipes.update(0.1, eye.set(68, 0, 8));
  expect(pipes.group.children).toContain(batch);
  pipes.update(0.1, eye.set(10, 0, 8));
  expect(pipes.group.children).toHaveLength(2);
  expect(batch.parent).toBeNull();
  pipes.update(0.1, eye.set(150, 0, 8));
  pipes.remove(pairs.map((p) => p.id));
  pipes.update(0.1);
  expect(pipes.group.children).toHaveLength(0);
});

test("tank batches track their gauges while distant and return individual meshes on approach", () => {
  const root = new Group(),
    districts = new Districts(root);
  const level = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  const v = { type: "tank2" as const, group: new Group(), meshes: new Map([["tank2_level" as const, level]]) };
  const look = { powered: true, working: true, fill: 0.2, load: 0, fluid: "gas" as const };
  const eye = { x: 120, z: 0 };
  districts.update(v, look, eye);
  districts.flush();
  expect(v.group.visible).toBeFalse();
  const batch = root.children[0];
  if (!(batch instanceof InstancedMesh)) throw Error("missing district");
  level.scale.y = 2;
  districts.update(v, { ...look, fill: 0.5 }, eye);
  districts.flush();
  const matrix = new Matrix4();
  batch.getMatrixAt(0, matrix);
  expect(matrix.elements[5]).toBe(2);
  districts.update(v, look, { x: 10, z: 0 });
  districts.flush();
  expect(v.group.visible).toBeTrue();
  expect(root.children).toHaveLength(0);
});
