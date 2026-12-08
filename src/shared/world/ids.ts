/** World chunking constants and stable entity ids (they encode where an entity comes from). */
/** Deposits are generated per region; vegetation per (smaller) chunk. */
export const REGION_SIZE = 192;
export const VEG_CHUNK = 64;

// ---- Stable ids (encode where an entity comes from, so anyone can regenerate it) ----
const ID_OFFSET = 20000;
const ID_SPAN = 40000;
/** Region deposits: 1e6 + key*8 + index. Starter deposits near spawn: 1..15. */
export const regionDepositId = (rx: number, rz: number, i: number) =>
  1e6 + ((rx + ID_OFFSET) * ID_SPAN + (rz + ID_OFFSET)) * 8 + i;
export const vegChunkKey = (cx: number, cz: number) => (cx + ID_OFFSET) * ID_SPAN + (cz + ID_OFFSET);
/** Branch ids: chunkKey * 64 + index. */
export const branchId = (cx: number, cz: number, i: number) => vegChunkKey(cx, cz) * 64 + i + 1;
/** Trees per chunk stay well under 1024. */
export const treeId = (cx: number, cz: number, i: number) => vegChunkKey(cx, cz) * 1024 + i;
export const treeChunkKey = (id: number) => Math.floor(id / 1024);

export function decodeKey(key: number): [number, number] {
  const a = Math.floor(key / ID_SPAN);
  return [a - ID_OFFSET, key - a * ID_SPAN - ID_OFFSET];
}
