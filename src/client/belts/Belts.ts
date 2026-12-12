import * as THREE from "three";
import type { BeltTier } from "../../shared/data/ports";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { type RouteStyle, routePath } from "../../shared/routing/route";
import { type BeltPath, beltPath, type Heightfield, type PortEnd } from "../../shared/rules/beltCurve";
import { beltSpeed, portEnd } from "../../shared/rules/belts";
import { AO_LAYER, receiveAo } from "../render/post/receiveAo";
import { BeltItems } from "./BeltItems";
import { beltGeometry, TILE } from "./beltGeometry";

/** Plain belts: rubber with amber chevrons. Mk2: a darker band with a cyan and a violet chevron. */
const LOOKS = {
  1: { band: "#1c1e23", ribs: "#2a2d33", chevrons: ["rgba(217,164,65,0.75)"], rails: "#59606b" },
  2: {
    band: "#111318",
    ribs: "#1c2029",
    chevrons: ["rgba(108,232,255,0.9)", "rgba(184,140,255,0.85)"],
    rails: "#c9d3dc",
  },
} as const;

/** The band's texture: its chevrons point the way it runs (+v). */
function chevrons(look: (typeof LOOKS)[1 | 2]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = look.band;
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = look.ribs;
    for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 64, 2);
    g.lineWidth = 7;
    const n = look.chevrons.length;
    look.chevrons.forEach((color, i) => {
      // Tip toward the top of the canvas: textures upload flipped (flipY), so the top is +v, the way the belt runs.
      const y = 88 - (n === 1 ? 0 : 64 * i - 22);
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(10, y);
      g.lineTo(32, y - 48 / n);
      g.lineTo(54, y);
      g.stroke();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Laid {
  state: BeltState;
  path: BeltPath;
  /** The state's tier, kept beside the path so the player can ride it (beltRide). */
  tier: BeltTier;
  mesh: THREE.Mesh;
}

const _closest = { x: 0, y: 0, z: 0 };

/**
 * Conveyor belts in the world (server state): each drawn along the same curve
 * the server measured (shared beltCurve), its band scrolling at belt speed,
 * and the items riding them (BeltItems). A belt waits to be drawn until both
 * its machines are placed.
 */
export class Belts {
  readonly group = new THREE.Group();
  readonly laid = new Map<number, Laid>();
  private readonly waiting = new Map<number, BeltState>();
  readonly items = new BeltItems();
  /** Per tier: the band's scrolling texture, and [band, metal] materials. */
  private readonly looks = ([1, 2] as const).map((tier) => {
    const map = chevrons(LOOKS[tier]);
    const band = new THREE.MeshStandardMaterial({ map, roughness: tier === 2 ? 0.6 : 0.85 });
    band.onBeforeCompile = (s) => receiveAo(s);
    const metal = new THREE.MeshStandardMaterial({ color: LOOKS[tier].rails, roughness: 0.4, metalness: 0.7 });
    metal.onBeforeCompile = (s) => receiveAo(s);
    return { tier, map, materials: [band, metal] };
  });

  constructor(
    private readonly world: Heightfield,
    private readonly machine: (id: number) => MachineState | undefined,
  ) {
    this.group.add(this.items.group);
  }

  /** Every belt, as the rules see them. */
  *states(): Iterable<BeltState> {
    for (const b of this.laid.values()) yield b.state;
    yield* this.waiting.values();
  }

  /** Belts with an end on machine `id`. */
  of(id: number): BeltState[] {
    return [...this.states()].filter((b) => b.from === id || b.to === id);
  }

  set(list: BeltState[]) {
    for (const s of list) {
      const known = this.laid.get(s.id);
      if (known && (known.state.tier ?? 1) !== (s.tier ?? 1)) known.mesh.material = this.materialsOf(s); // upgraded
      if (known) [known.state, known.tier] = [s, s.tier ?? 1];
      else this.waiting.set(s.id, s);
      this.items.sync(s.id, s.items);
    }
    this.hangWaiting();
  }

  remove(ids: number[]) {
    for (const id of ids) {
      const b = this.laid.get(id);
      if (b) {
        this.group.remove(b.mesh);
        b.mesh.geometry.dispose();
      }
      this.laid.delete(id);
      this.waiting.delete(id);
      this.items.drop(id);
    }
  }

  /** The path between two ports (curved, or square with `style` "straight"), as the server measures it (null if a machine or port is missing). */
  pathBetween(a: MachineState, aPort: number, b: MachineState, bPort: number, style?: RouteStyle): BeltPath | null {
    const A = portEnd(a, aPort, this.world);
    const B = portEnd(b, bPort, this.world);
    return A && B ? (routePath(A, B, this.world, style) ?? beltPath(A, B, this.world)) : null;
  }

  /** A loose curve from a port to a point on the ground (the end facing back along the span). */
  pathTo(from: PortEnd, x: number, y: number, z: number): BeltPath {
    const l = Math.hypot(x - from.x, z - from.z) || 1;
    return beltPath(from, { x, y, z, dx: -(x - from.x) / l, dz: -(z - from.z) / l }, this.world);
  }

  update(dt: number) {
    this.hangWaiting();
    for (const look of this.looks) look.map.offset.y -= (beltSpeed(look.tier) * dt) / TILE;
    this.items.update(dt, (id) => {
      const b = this.laid.get(id);
      return b && { path: b.path, length: b.state.length, speed: beltSpeed(b.state.tier) };
    });
  }

  /** The belt whose centerline passes within 0.6 m of the ray, nearest along it (up to `reach`). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): BeltState | null {
    let best: BeltState | null = null;
    let bestT = reach;
    for (const b of this.laid.values()) {
      for (const p of b.path.points) {
        const t = (p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z;
        if (t < 0 || t > bestT) continue;
        _closest.x = o.x + d.x * t;
        _closest.y = o.y + d.y * t;
        _closest.z = o.z + d.z * t;
        if (Math.hypot(p.x - _closest.x, p.y - _closest.y, p.z - _closest.z) < 0.6) {
          bestT = t;
          best = b.state;
        }
      }
    }
    return best;
  }

  private materialsOf(s: BeltState): THREE.Material[] {
    return (this.looks[(s.tier ?? 1) - 1] ?? this.looks[0])?.materials ?? [];
  }

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.from);
      const b = this.machine(s.to);
      const path = a && b ? this.pathBetween(a, s.fromPort, b, s.toPort, s.style) : null;
      if (!path) continue;
      const mesh = new THREE.Mesh(beltGeometry(path, this.world), this.materialsOf(s));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.layers.enable(AO_LAYER);
      this.group.add(mesh);
      this.laid.set(id, { state: s, path, tier: s.tier ?? 1, mesh });
      this.waiting.delete(id);
    }
  }
}
