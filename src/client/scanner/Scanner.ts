import * as THREE from "three";
import { ITEMS } from "../../shared/data/items";
import { RESOURCE_NODES, type ResourceNodeType } from "../../shared/data/resources";
import { t } from "../../shared/i18n/t";
import { seam, seams } from "../../shared/mills/cycles";
import type { ResourceNodeSpawn } from "../../shared/world/deposits";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { disposeSprite, textSprite } from "../render/textSprite";
import { columnGeo, type Found, glow, ringGeo, waveGeo } from "./markers";

/** How far the pulse reaches (m), how many deposits it shows and for how long (s). */
const RANGE = 320;
const COUNT = 3;
const LIFE = 10;
/** The pulse sweeps outward at this speed (m/s); each deposit lights up as it passes. */
const SWEEP = 220;
/** Holding V this long (s) switches the resource instead of pulsing. */
const HOLD = 0.4;
type ScanType = ResourceNodeType | (typeof seams)[number];
const TYPES: ScanType[] = ["ferrite", "coal", "copper", "titanium", "uranium", ...seams];
export const COLORS: Record<ResourceNodeType, string> = {
  ferrite: "#ff8a3a",
  coal: "#9fc4ff",
  copper: "#4fe0b5",
  titanium: "#c4b0ff",
  uranium: "#5cff6a",
};

/**
 * The suit's deposit scanner (V): a pulse sweeps out from the player and marks the nearest deposits of the chosen
 * resource within 320 m with a column of light and a distance label for a few seconds. Holding V switches the resource
 * it looks for (not Shift+V: Shift is sprint).
 */
export class Scanner {
  readonly group = new THREE.Group();
  /** What V looks for. */
  type: ScanType = "ferrite";
  /** Deposits a sweep found (the map reveals them). */
  onReveal: (ids: number[]) => void = () => {};
  /** The deposits the last sweep marked (each lit once `age` passes its `at`: the HUD compass shows those). */
  found: Found[] = [];
  private readonly wave = new THREE.Mesh(waveGeo, glow(COLORS.ferrite));
  /** Seconds since the last pulse. */
  age = LIFE;
  private readonly near: ResourceNodeSpawn[] = [];
  /** How long V has been held, while it may still become a tap (null: not deciding). */
  private holding: number | null = null;

  constructor(
    private readonly world: WorldGen,
    private readonly pos: THREE.Vector3,
    private readonly audio: Audio,
    private readonly say: (text: string, color: string) => void,
  ) {
    this.wave.visible = false;
    this.group.add(this.wave);
  }

  /** `active`: the player may use it (no menu open). */
  update(input: Input, dt: number, active: boolean) {
    if (active && input.pressed("scan")) this.holding = 0;
    if (this.holding !== null) {
      if (!active) this.holding = null;
      else if (!input.down("scan")) {
        this.holding = null; // released early: a tap
        this.pulse();
      } else {
        this.holding += dt;
        if (this.holding >= HOLD) {
          this.holding = null; // held: switch, and no pulse on release
          this.switchType();
        }
      }
    }
    this.age += dt;
    const r = this.age * SWEEP;
    this.wave.visible = r < RANGE;
    if (this.wave.visible) {
      this.wave.scale.setScalar(Math.max(r, 0.1));
      this.wave.material.opacity = 0.7 * (1 - r / RANGE);
    }
    for (const f of this.found) this.fade(f);
    if (this.age > LIFE) this.clear();
  }

  private switchType() {
    this.type = TYPES[(TYPES.indexOf(this.type) + 1) % TYPES.length]!;
    this.say(t("prompts.scanType", { name: this.name(this.type) }), this.color());
    this.audio.ui("click");
  }

  private color() {
    return this.type in COLORS
      ? COLORS[this.type as ResourceNodeType]
      : ITEMS[this.type as (typeof seams)[number]].color;
  }
  private name(t: ScanType) {
    if (!(t in RESOURCE_NODES)) return ITEMS[t as (typeof seams)[number]].short;
    return ITEMS[RESOURCE_NODES[t as ResourceNodeType].item].short;
  }

  /** Sweep the area: mark the closest deposits of the chosen type. */
  pulse() {
    this.clear();
    const { x, z } = this.pos;
    const hits = this.world
      .depositsNear(x, z, RANGE, this.near)
      .filter((d) => d.type === this.type || seam(d.id).item === this.type)
      .map((d) => ({ d, dist: Math.hypot(d.x - x, d.z - z) }))
      .filter((h) => h.dist <= RANGE)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, COUNT);
    this.age = 0;
    this.wave.position.set(x, this.pos.y + 0.2, z);
    this.wave.material.color.set(this.color());
    this.audio.ui("scan");
    const none = t("prompts.scanNone", { name: this.name(this.type).toLowerCase(), range: RANGE });
    if (!hits.length) return this.say(none, "#ff6a50");
    for (const { d, dist } of hits) this.found.push(this.marker(d, dist));
    this.onReveal(hits.map((h) => h.d.id));
  }

  private marker(d: ResourceNodeSpawn, dist: number): Found {
    const color = this.color();
    const column = glow(color);
    const ring = new THREE.Mesh(ringGeo, glow(color));
    ring.position.y = 0.15;
    const root = new THREE.Group();
    root.position.set(d.x, d.y, d.z);
    root.add(new THREE.Mesh(columnGeo, column), ring);
    this.group.add(root);
    const vein = seam(d.id),
      deep = `↓ ${ITEMS[vein.item].short} ×${vein.purity}`;
    const label = this.label(d.type, dist, deep);
    root.add(label);
    const size = RESOURCE_NODES[d.type].radius * d.scale + 0.8;
    return {
      type: d.type,
      root,
      column,
      ring,
      label,
      deep,
      deepScan: !(this.type in COLORS),
      color,
      shown: Math.round(dist),
      size,
      at: dist / SWEEP,
      x: d.x,
      z: d.z,
    };
  }

  private label(t: ResourceNodeType, dist: number, deep: string) {
    const s = textSprite(`${this.name(t)} · ${Math.round(dist)} m · ${deep}`, COLORS[t], 0.6);
    s.material.sizeAttenuation = false; // readable however far the deposit is
    s.scale.multiplyScalar(0.06);
    s.position.y = 5;
    s.material.opacity = 0;
    return s;
  }

  private fade(f: Found) {
    const t = this.age - f.at;
    const fade = t < 0 ? 0 : Math.min(1, t * 5) * Math.min(1, (LIFE - this.age) / 1.5);
    f.column.opacity = 0.5 * fade;
    const beat = (Math.max(t, 0) * 0.8) % 1;
    f.ring.material.opacity = fade * (1 - beat);
    f.ring.scale.setScalar((1 + beat * 0.6) * f.size);
    // Keep the distance current as the player walks toward it (redrawn only when it changes).
    const dist = Math.round(Math.hypot(f.x - this.pos.x, f.z - this.pos.z));
    if (fade > 0 && Math.abs(dist - f.shown) >= 2) {
      f.root.remove(f.label);
      disposeSprite(f.label);
      f.label = this.label(f.type, dist, f.deep);
      f.root.add(f.label);
      f.shown = dist;
    }
    f.label.material.opacity = fade;
  }

  private clear() {
    for (const f of this.found) {
      this.group.remove(f.root);
      f.column.dispose();
      f.ring.material.dispose();
      disposeSprite(f.label);
    }
    this.found = [];
  }
}
