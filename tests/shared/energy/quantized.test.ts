import { expect, test } from "bun:test";

interface Doc {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  accessors: {
    bufferView: number;
    byteOffset?: number;
    componentType: number;
    normalized?: boolean;
    count: number;
    type: string;
  }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}

/** compact.py stores normals as normalized signed bytes: legal only under KHR_mesh_quantization, 4-byte aligned. */
test("machines.glb's byte normals follow KHR_mesh_quantization and are still unit vectors", async () => {
  const bytes = new Uint8Array(await Bun.file("assets/machines/machines.glb").arrayBuffer());
  const view = new DataView(bytes.buffer);
  const jsonLength = view.getUint32(12, true);
  const doc: Doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  const bin = 20 + jsonLength + 8;
  expect(view.getUint32(bin - 4, true)).toBe(0x004e4942); // "BIN"
  for (const list of [doc.extensionsUsed, doc.extensionsRequired])
    expect(list?.filter((e) => e === "KHR_mesh_quantization")).toHaveLength(1);
  const normals = new Set(doc.meshes.flatMap((m) => m.primitives.map((p) => p.attributes.NORMAL ?? -1)));
  expect(normals.has(-1)).toBeFalse();
  let worst = 0;
  for (const index of normals) {
    const a = doc.accessors[index]!;
    const v = doc.bufferViews[a.bufferView]!;
    expect([a.componentType, a.normalized, a.type, v.byteStride]).toEqual([5120, true, "VEC3", 4]);
    expect(((v.byteOffset ?? 0) + (a.byteOffset ?? 0)) % 4).toBe(0);
    expect(v.byteLength).toBe(a.count * 4);
    const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let i = 0; i < a.count; i += 7) {
      const n = [0, 1, 2].map((k) => Math.max(view.getInt8(at + i * 4 + k) / 127, -1));
      worst = Math.max(worst, Math.abs(Math.hypot(n[0]!, n[1]!, n[2]!) - 1));
    }
  }
  expect(worst).toBeLessThan(0.02); // rounding to 1/127 never bends a normal by more than about a degree
});
