import { MACHINE_PARTS } from "../../src/client/machines/machineLibrary";
import { MACHINES, type MachineType } from "../../src/shared/data/machines";
import { RECIPES } from "../../src/shared/data/recipes";

const late = new Set<string>();
for (const type of Object.keys(MACHINE_PARTS) as MachineType[]) {
  const tech = RECIPES.find((r) => r.output === MACHINES[type].item)?.tech;
  if (tech && tech !== "logistics") for (const part of MACHINE_PARTS[type]) late.add(part);
}

interface Library {
  nodes: { mesh: number; name: string; children?: number[] }[];
  scenes: { nodes: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number }[];
  bufferViews: { byteOffset?: number; byteLength: number }[];
  buffers: { byteLength: number }[];
}

// These two libraries consist entirely of independent, static nodes. Copy whole buffer views;
// reindex references, never dequantize or re-encode vertex data.
export function splitLibrary(bytes: Uint8Array) {
  const data = Buffer.from(bytes);
  const end = 20 + data.readUInt32LE(12);
  const src: Library = JSON.parse(data.toString("utf8", 20, end));
  if (src.nodes.some((n) => n.children || n.mesh === undefined) || src.buffers.length !== 1 || src.scenes.length !== 1)
    throw Error("Non-flat GLB");
  return [false, true].map((advanced) => {
    const dst: Library = structuredClone(src);
    dst.nodes = [];
    dst.meshes = [];
    dst.accessors = [];
    dst.bufferViews = [];
    const chunks: Buffer[] = [];
    const views = new Map<number, number>();
    const ids = new Map<number, number>();
    let size = 0;
    function accessor(id: number) {
      if (ids.has(id)) return ids.get(id)!;
      const a = src.accessors[id]!;
      const index = a.bufferView;
      if (!views.has(index)) {
        const v = src.bufferViews[index]!;
        const start = end + 8 + (v.byteOffset ?? 0);
        const chunk = data.subarray(start, start + v.byteLength);
        if (chunk.length !== v.byteLength) throw Error("Truncated buffer");
        views.set(index, dst.bufferViews.push({ ...v, byteOffset: size }) - 1);
        const pad = (4 - (chunk.length % 4)) % 4;
        chunks.push(chunk, Buffer.alloc(pad));
        size += chunk.length + pad;
      }
      const next = dst.accessors.push({ ...a, bufferView: views.get(index)! }) - 1;
      ids.set(id, next);
      return next;
    }
    for (const node of src.nodes) {
      if (late.has(node.name.replace(/_lod1$/, "")) !== advanced) continue;
      const mesh = structuredClone(src.meshes[node.mesh]!);
      for (const p of mesh.primitives) {
        p.indices = accessor(p.indices);
        for (const attr of Object.keys(p.attributes)) p.attributes[attr] = accessor(p.attributes[attr]!);
      }
      dst.nodes.push({ ...node, mesh: dst.meshes.push(mesh) - 1 });
    }
    dst.scenes[0]!.nodes = dst.nodes.map((_, i) => i);
    dst.buffers[0]!.byteLength = size;
    const json = Buffer.from(JSON.stringify(dst));
    const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
    const header = Buffer.from(data.subarray(0, 20));
    header.writeUInt32LE(28 + padded.length + size, 8);
    header.writeUInt32LE(padded.length, 12);
    const bin = Buffer.from(data.subarray(end, end + 8));
    bin.writeUInt32LE(size, 0);
    return Buffer.concat([header, padded, bin, ...chunks]);
  });
}
