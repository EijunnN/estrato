import { expect } from "bun:test";

/** Just the glTF JSON chunk of a .glb: enough to check mesh names and vertex attributes. */
export interface GltfJson {
  nodes: { name: string; mesh?: number }[];
  meshes: { name: string; primitives: { attributes: Record<string, number> }[] }[];
}

export async function readGlb(path: string): Promise<GltfJson> {
  const bytes = new Uint8Array(await Bun.file(path).arrayBuffer());
  const view = new DataView(bytes.buffer);
  expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
  const jsonLength = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
}

/** Vertex attribute names of the node called `name` (empty if missing). */
export function attributesOf(gltf: GltfJson, name: string): string[] {
  const node = gltf.nodes.find((n) => n.name === name);
  return Object.keys(gltf.meshes[node?.mesh ?? -1]?.primitives[0]?.attributes ?? {});
}
