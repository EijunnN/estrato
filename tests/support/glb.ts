import { expect } from "bun:test";

/** Just the glTF JSON chunk of a .glb: enough to check mesh names and vertex attributes. */
export interface GltfJson {
  nodes: { name: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { name: string; primitives: { indices?: number; attributes: Record<string, number> }[] }[];
  /** POSITION accessors carry their bounding box. */
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  accessors?: { count: number; bufferView: number; byteOffset?: number; min?: number[]; max?: number[] }[];
}

export async function readGlb(path: string): Promise<GltfJson> {
  const bytes = new Uint8Array(await Bun.file(path).arrayBuffer());
  const view = new DataView(bytes.buffer);
  expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
  const jsonLength = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
}

/** Several .glb files read as one library: the file that holds the node called `name` (the first one if none does). */
export async function readGlbs(paths: string[]): Promise<(name: string) => GltfJson> {
  const all = await Promise.all(paths.map(readGlb));
  return (name) => all.find((g) => g.nodes.some((n) => n.name === name)) ?? all[0]!;
}

/** Vertex attribute names of the node called `name` (empty if missing). */
export function attributesOf(gltf: GltfJson, name: string): string[] {
  const node = gltf.nodes.find((n) => n.name === name);
  return Object.keys(gltf.meshes[node?.mesh ?? -1]?.primitives[0]?.attributes ?? {});
}

/** Bounding box [min, max] of the node called `name` (game space: the exporter writes Y up). */
export function boundsOf(gltf: GltfJson, name: string): [number[], number[]] {
  const node = gltf.nodes.find((n) => n.name === name);
  const at = gltf.meshes[node?.mesh ?? -1]?.primitives[0]?.attributes.POSITION ?? -1;
  const a = gltf.accessors?.[at];
  return [a?.min ?? [], a?.max ?? []];
}
