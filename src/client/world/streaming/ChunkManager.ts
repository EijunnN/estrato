import * as THREE from "three";
import type { VegetationChunk } from "../../../shared/world/vegetation";
import type { WorldGen } from "../../../shared/world/worldgen";
import { AO_LAYER } from "../../render/post/receiveAo";
import { buildChunkGeometry } from "../terrain/chunkGeometry";
import { CHUNK, CHUNK_RES, type Ground } from "./Ground";

/** LOD rings (Chebyshev distance in chunks) → quads per side. */
const LODS: Array<{ maxRing: number; res: number }> = [
  { maxRing: 2, res: CHUNK_RES },
  { maxRing: 4, res: 24 },
  { maxRing: 99, res: 12 },
];

export interface ChunkListener {
  /** Vegetation & props for a chunk entering the near range. */
  onVegetationLoad(chunk: VegetationChunk): void;
  onVegetationUnload(cx: number, cz: number): void;
}

interface Chunk {
  cx: number;
  cz: number;
  res: number;
  dirty?: boolean;
  mesh: THREE.Mesh | null;
  veg: boolean;
}

const key = (cx: number, cz: number) => `${cx},${cz}`;

/**
 * Streams the infinite terrain around a focus point. Each frame it does a
 * bounded amount of work (ms budget): nearest missing/outdated chunks first,
 * full resolution close by and coarser rings further away, vegetation only
 * within `vegRadius` chunks. Far chunks are released.
 */
export class ChunkManager {
  readonly group = new THREE.Group();
  private chunks = new Map<string, Chunk>();
  private focusCx = NaN;
  private focusCz = NaN;
  private queue: Array<{ cx: number; cz: number; d: number }> = [];
  budgetMs = 3;

  constructor(
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly material: THREE.Material,
    private readonly listener: ChunkListener,
    readonly viewRadius = 7,
    readonly vegRadius = 4,
  ) {}

  private lodFor(ring: number) {
    return LODS.find((l) => ring <= l.maxRing)!.res;
  }

  /** Synchronously build everything around a point (behind the loading screen). */
  preload(x: number, z: number) {
    this.setFocus(x, z);
    while (this.queue.length) this.process(this.queue.shift()!);
  }

  update(x: number, z: number) {
    this.setFocus(x, z);
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < this.budgetMs) this.process(this.queue.shift()!);
  }

  get pending() {
    return this.queue.length;
  }

  get loadedCount() {
    return this.chunks.size;
  }

  private setFocus(x: number, z: number) {
    const fcx = Math.floor(x / CHUNK),
      fcz = Math.floor(z / CHUNK);
    const dirty = this.ground.cuts.dirty;
    if (fcx === this.focusCx && fcz === this.focusCz && !dirty.size) return;
    for (const k of dirty) {
      const c = this.chunks.get(k);
      if (c) c.dirty = true;
    }
    dirty.clear();
    this.focusCx = fcx;
    this.focusCz = fcz;

    // Unload far chunks.
    for (const [k, c] of this.chunks) {
      const ring = Math.max(Math.abs(c.cx - fcx), Math.abs(c.cz - fcz));
      if (ring > this.viewRadius + 1) this.unload(k, c);
      else if (c.veg && ring > this.vegRadius + 1) {
        c.veg = false;
        this.listener.onVegetationUnload(c.cx, c.cz);
      }
    }
    // Rebuild the work queue, nearest first.
    const q: typeof this.queue = [];
    const R = this.viewRadius;
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const cx = fcx + dx,
          cz = fcz + dz;
        const ring = Math.max(Math.abs(dx), Math.abs(dz));
        const c = this.chunks.get(key(cx, cz));
        const wantVeg = ring <= this.vegRadius;
        if (!c || c.dirty || c.res !== this.lodFor(ring) || (wantVeg && !c.veg))
          q.push({ cx, cz, d: dx * dx + dz * dz });
      }
    }
    q.sort((a, b) => a.d - b.d);
    this.queue = q;
  }

  private process(job: { cx: number; cz: number }) {
    const { cx, cz } = job;
    const ring = Math.max(Math.abs(cx - this.focusCx), Math.abs(cz - this.focusCz));
    if (ring > this.viewRadius) return;
    const res = this.lodFor(ring);
    const k = key(cx, cz);
    let c = this.chunks.get(k);
    if (!c) {
      c = { cx, cz, res: 0, mesh: null, veg: false };
      this.chunks.set(k, c);
    }

    if (c.dirty || c.res !== res) {
      c.dirty = false;
      // Full-res chunks keep their exact samples for physics/grass.
      if (res === CHUNK_RES && c.res !== res) {
        const n = CHUNK_RES + 1;
        const data = new Float32Array(n * n);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) data[j * n + i] = this.ground.rawAt(cx * CHUNK_RES + i, cz * CHUNK_RES + j);
        this.ground.setChunk(cx, cz, data);
      } else if (res !== CHUNK_RES && c.res === CHUNK_RES) {
        this.ground.dropChunk(cx, cz);
      }
      const height = this.ground.cuts.sampler(cx, cz, res, (ix, iz) => this.ground.rawAt(ix, iz));
      const geo = buildChunkGeometry(cx, cz, res, height, (x, z, out) => this.world.biomeWeights(x, z, out));
      if (c.mesh) {
        c.mesh.geometry.dispose();
        c.mesh.geometry = geo;
      } else {
        c.mesh = new THREE.Mesh(geo, this.material);
        c.mesh.receiveShadow = true;
        c.mesh.layers.enable(AO_LAYER);
        c.mesh.castShadow = res === CHUNK_RES;
        c.mesh.matrixAutoUpdate = false;
        this.group.add(c.mesh);
      }
      c.mesh.castShadow = res === CHUNK_RES;
      c.res = res;
    }

    if (ring <= this.vegRadius && !c.veg) {
      c.veg = true;
      this.listener.onVegetationLoad(this.world.vegetationChunk(cx, cz));
    }
  }

  private unload(k: string, c: Chunk) {
    if (c.mesh) {
      this.group.remove(c.mesh);
      c.mesh.geometry.dispose();
    }
    if (c.res === CHUNK_RES) this.ground.dropChunk(c.cx, c.cz);
    if (c.veg) this.listener.onVegetationUnload(c.cx, c.cz);
    this.chunks.delete(k);
  }
}
