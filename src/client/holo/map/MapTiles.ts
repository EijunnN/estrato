import { WORLD } from "../../../shared/data/constants";
import { LruCache } from "../../../shared/util/lruCache";
import { clamp, smoothstep } from "../../../shared/util/math";
import { type BiomeWeights, TOXIC, type WorldGen } from "../../../shared/world/worldgen";

/** Each tile covers this many meters a side and is drawn at TILE_PX pixels (2 m per pixel)... */
export const TILE_M = 128;
const TILE_PX = 64;
/** ...or at half that (4 m per pixel, a quarter of the work) once the view is wider than COARSE_FROM meters. */
const COARSE_PX = 32;
const COARSE_FROM = 1600;

/** The tile resolution (px a side) for a view `width` meters across. */
export const tilePx = (width: number) => (width > COARSE_FROM ? COARSE_PX : TILE_PX);
/** Topographic contour every 4 m of height, a stronger one every 20 m. */
const CONTOUR = 4;

type RGB = [number, number, number];
const DEEP: RGB = [8, 24, 44];
const SHALLOW: RGB = [24, 74, 104];
const SHORE: RGB = [96, 186, 214];
/** Land by biome, low to high ground: radar greens (meadow), ochre (arid), pale blue-grey (tundra), dark olive (toxic). */
const LAND: Array<[RGB, RGB]> = [
  [
    [22, 46, 44],
    [70, 86, 78],
  ],
  [
    [92, 64, 28],
    [156, 116, 62],
  ],
  [
    [70, 88, 104],
    [158, 176, 190],
  ],
  [
    [30, 40, 16],
    [64, 74, 30],
  ],
];
const FOREST: RGB = [28, 92, 50];
const LINE: RGB = [126, 214, 196];
const ACID: RGB = [160, 255, 46];

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const key = (tx: number, tz: number, px: number) =>
  ((tx + 32768) * 65536 + (tz + 32768)) * 2 + (px === TILE_PX ? 0 : 1);

/**
 * The tactical map's ground, drawn from the deterministic world in cached
 * 128 m tiles: water deepening to navy with a pale shoreline; land colored by
 * biome (radar green meadows, ochre badlands, pale blue-grey tundra, dark
 * olive toxic land) with soft hill shading, faint contour lines and greener
 * forests; toxic air and toxic land hatched in acid green. Only a few new tiles are drawn
 * per frame (about 3 ms each, a quarter of that for the coarse ones far out) so zooming and dragging never stall;
 * a tile not drawn yet shows the other resolution if that one is cached.
 */
export class MapTiles {
  /** Room for a whole 2400 m view (about 20 × 14 tiles) twice over, so panning it doesn't redraw what it just left. */
  private readonly cache = new LruCache<HTMLCanvasElement>(640);
  private budget = 0;
  private readonly w: BiomeWeights = [1, 0, 0, 0];
  /** Tiles asked for this frame that were not drawn yet. */
  pending = 0;

  constructor(private readonly world: WorldGen) {}

  /** Call once per frame before asking for tiles. */
  beginFrame(maxNew = 2) {
    this.budget = maxNew;
    this.pending = 0;
  }

  /**
   * The tile's canvas at `px` a side, or null if it is not drawn yet and this frame's budget is spent (then the other
   * resolution, if cached, stands in). The budget counts full tiles: a coarse one costs a quarter.
   */
  get(tx: number, tz: number, px = TILE_PX): HTMLCanvasElement | null {
    const k = key(tx, tz, px);
    const hit = this.cache.peek(k);
    if (hit) return this.cache.get(k, () => hit);
    const cost = (px * px) / (TILE_PX * TILE_PX);
    if (this.budget < cost) {
      this.pending++;
      return this.cache.peek(key(tx, tz, px === TILE_PX ? COARSE_PX : TILE_PX)) ?? null;
    }
    this.budget -= cost;
    return this.cache.get(k, () => this.draw(tx, tz, px));
  }

  private draw(tx: number, tz: number, px: number): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = px;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    const img = ctx.createImageData(px, px);
    const x0 = tx * TILE_M;
    const z0 = tz * TILE_M;
    const step = TILE_M / px;
    const n = px + 1; // samples per side: the extra row and column give the slopes and contours
    const h = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) h[j * n + i] = this.world.height(x0 + i * step, z0 + j * step);
    for (let j = 0; j < px; j++)
      for (let i = 0; i < px; i++) {
        const x = x0 + (i + 0.5) * step;
        const z = z0 + (j + 0.5) * step;
        const c = this.pixel(h, n, i, j, x, z, step);
        const o = (j * px + i) * 4;
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  private pixel(h: Float32Array, n: number, i: number, j: number, x: number, z: number, step: number): RGB {
    const here = h[j * n + i]!;
    const right = h[j * n + i + 1]!;
    const down = h[(j + 1) * n + i]!;
    const sea = WORLD.SEA_LEVEL;
    let c: RGB;
    if (here <= sea) {
      const shore = right > sea || down > sea;
      c = shore ? SHORE : mix(SHALLOW, DEEP, clamp((sea - here) / 8, 0, 1));
    } else {
      const w = this.world.biomeWeights(x, z, this.w);
      const t = clamp((here - sea) / 45, 0, 1);
      c = [0, 0, 0];
      for (let b = 0; b < 4; b++) {
        const land = mix(LAND[b]![0], LAND[b]![1], t);
        for (let k = 0; k < 3; k++) c[k]! += land[k]! * w[b]!;
      }
      c = mix(c, FOREST, 0.55 * (w[0] + w[2] * 0.4) * smoothstep(0.35, 0.7, this.world.biomes.forest(x, z, here)));
      // Hill shading: light from the north-west.
      const shade = clamp(1 + ((right - here) * -0.7 + (down - here) * -0.7) * 0.35, 0.55, 1.45);
      c = [c[0] * shade, c[1] * shade, c[2] * shade];
      const band = (v: number, step: number) => Math.floor((v - sea) / step);
      if (band(here, CONTOUR) !== band(right, CONTOUR) || band(here, CONTOUR) !== band(down, CONTOUR)) {
        const major =
          band(here, CONTOUR * 5) !== band(right, CONTOUR * 5) || band(here, CONTOUR * 5) !== band(down, CONTOUR * 5);
        c = mix(c, LINE, major ? 0.45 : 0.2);
      }
    }
    const tox = Math.max(this.world.toxicity(x, z), this.w[3] > 0.3 && here > sea ? TOXIC.THRESHOLD + 0.01 : 0);
    if (tox > TOXIC.THRESHOLD) {
      // Hatching on global pixel rows, so it runs on across tile borders.
      const hatch = (((Math.floor(x / step) + Math.floor(z / step)) % 6) + 6) % 6 < 2;
      c = mix(c, ACID, (hatch ? 0.55 : 0.28) * (0.7 + 0.3 * smoothstep(TOXIC.THRESHOLD, 1, tox)));
    }
    return c;
  }
}
