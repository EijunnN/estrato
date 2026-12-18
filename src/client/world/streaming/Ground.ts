import { VEG_CHUNK } from "../../../shared/world/ids";
import type { WorldGen } from "../../../shared/world/worldgen";
import { Excavation } from "./Excavation";

/** Quads per chunk side at full resolution. Grid spacing = CHUNK / RES (global, aligned at 0). */
export const CHUNK_RES = 48;
export const CHUNK = VEG_CHUNK;
export const SPACING = CHUNK / CHUNK_RES;

const key = (cx: number, cz: number) => cx * 65536 + cz;

/**
 * Exact ground surface. Heights live on one global grid (spacing 1.33 m); chunks
 * that are loaded at full resolution keep their samples here, everything else
 * falls back to the analytic generator (which yields the very same values).
 * The triangulation matches the rendered terrain, so physics, grass and props
 * sit precisely on what you see.
 */
export class Ground {
  readonly cuts = new Excavation(CHUNK, CHUNK_RES);
  private chunks = new Map<number, Float32Array>();
  private lastKey = NaN;
  private lastData: Float32Array | undefined;

  constructor(readonly world: WorldGen) {}

  setChunk(cx: number, cz: number, heights: Float32Array) {
    this.chunks.set(key(cx, cz), heights);
    this.lastKey = NaN;
  }

  dropChunk(cx: number, cz: number) {
    this.chunks.delete(key(cx, cz));
    this.lastKey = NaN;
  }

  /** Height at global grid vertex (ix, iz). */
  at(ix: number, iz: number): number {
    return this.cuts.at(ix, iz, this.rawAt(ix, iz));
  }

  rawAt(ix: number, iz: number): number {
    const cx = Math.floor(ix / CHUNK_RES),
      cz = Math.floor(iz / CHUNK_RES);
    const k = key(cx, cz);
    let data: Float32Array | undefined;
    if (k === this.lastKey) data = this.lastData;
    else {
      data = this.chunks.get(k);
      this.lastKey = k;
      this.lastData = data;
    }
    if (data) return data[(iz - cz * CHUNK_RES) * (CHUNK_RES + 1) + (ix - cx * CHUNK_RES)]!;
    return this.world.height(ix * SPACING, iz * SPACING);
  }

  /** Height on the triangulated surface. Cell split: (a,b,d) + (b,c,d). */
  height(x: number, z: number, natural = false): number {
    const sample = natural ? this.rawAt : this.at;
    const gx = x / SPACING,
      gz = z / SPACING;
    const ix = Math.floor(gx),
      iz = Math.floor(gz);
    const fx = gx - ix,
      fz = gz - iz;
    const ha = sample.call(this, ix, iz);
    const hb = sample.call(this, ix, iz + 1);
    const hc = sample.call(this, ix + 1, iz + 1);
    const hd = sample.call(this, ix + 1, iz);
    if (fx + fz <= 1) return ha + (hd - ha) * fx + (hb - ha) * fz;
    return hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
  }

  normal(x: number, z: number, out: { x: number; y: number; z: number }) {
    const e = SPACING * 0.5;
    const dx = this.height(x + e, z) - this.height(x - e, z);
    const dz = this.height(x, z + e) - this.height(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz);
    out.x = -dx / l;
    out.y = (2 * e) / l;
    out.z = -dz / l;
    return out;
  }
}
