import { STRUCTURE, type StructureState } from "../../../shared/data/structures";

const half = STRUCTURE.GRID / 2;
const key = (x: number, z: number) => x * 65536 + z;
type Cell = { slabs: Map<number, StructureState>; limits?: Float32Array };

/** Derived entirely from replicated slabs. Never overwrite the original terrain samples. */
export class Excavation {
  private cells = new Map<number, Cell>();
  readonly dirty = new Set<string>();
  revision = 0;

  constructor(
    private readonly size: number,
    private readonly resolution: number,
  ) {}

  change(s: StructureState | undefined, remove = false) {
    if (s?.type !== "foundation" && s?.type !== "grav_foundation") return;
    this.revision++;
    // Include the coarsest LOD's intersecting cells and one more sample for normals.
    const margin = half + (2 * this.size) / 12;
    const chunk = (x: number) => Math.floor(x / this.size);
    for (let x = chunk(s.x - margin); x <= chunk(s.x + margin); x++) {
      for (let z = chunk(s.z - margin); z <= chunk(s.z + margin); z++) {
        const id = key(x, z);
        const cell: Cell = this.cells.get(id) ?? { slabs: new Map() };
        if (remove) cell.slabs.delete(s.id);
        else cell.slabs.set(s.id, s);
        if (cell.slabs.size) this.cells.set(id, cell);
        else this.cells.delete(id);
        delete cell.limits;
        this.dirty.add(`${x},${z}`);
      }
    }
  }

  /** Rasterize outwards: all three corners of every triangle over a slab must clear its top. */
  private raster(cell: Cell, cx: number, cz: number, res: number) {
    const n = res + 3;
    const limits = new Float32Array(n * n).fill(Infinity);
    const scale = res / this.size;
    for (const { x, y, z } of cell.slabs.values()) {
      const left = Math.max(-1, Math.floor((x - half) * scale) - cx * res);
      const right = Math.min(res + 1, Math.ceil((x + half) * scale) - cx * res);
      const back = Math.max(-1, Math.floor((z - half) * scale) - cz * res);
      const front = Math.min(res + 1, Math.ceil((z + half) * scale) - cz * res);
      for (let j = back; j <= front; j++)
        for (let i = left; i <= right; i++) {
          const index = (j + 1) * n + i + 1;
          limits[index] = Math.min(limits[index]!, y - 0.12);
        }
    }
    return limits;
  }

  at(ix: number, iz: number, raw: number) {
    const r = this.resolution;
    const x = Math.floor(ix / r),
      z = Math.floor(iz / r);
    const cell = this.cells.get(key(x, z));
    if (!cell) return raw;
    cell.limits ??= this.raster(cell, x, z, r);
    return Math.min(raw, cell.limits[(iz - z * r + 1) * (r + 3) + ix - x * r + 1]!);
  }

  sampler(cx: number, cz: number, res: number, raw: (x: number, z: number) => number) {
    const cell = this.cells.get(key(cx, cz));
    if (!cell) return raw;
    const limits = this.raster(cell, cx, cz, res);
    const step = this.resolution / res;
    return (x: number, z: number) => {
      const index = (z / step - cz * res + 1) * (res + 3) + x / step - cx * res + 1;
      return Math.min(raw(x, z), limits[index]!);
    };
  }
}
