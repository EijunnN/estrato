import * as THREE from "three";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { type BeltPath, beltPath, type Heightfield, type PortEnd } from "../../shared/rules/beltCurve";
import { BELT, portEnd } from "../../shared/rules/belts";
import { BeltItems } from "./BeltItems";
import { beltGeometry, TILE } from "./beltGeometry";

/** The band's texture: dark rubber with amber chevrons pointing the way it runs (+v). */
function chevrons(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#1c1e23";
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = "#2a2d33";
    for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 64, 2);
    g.strokeStyle = "rgba(217,164,65,0.75)";
    g.lineWidth = 7;
    g.beginPath();
    // Tip at the top of the canvas: textures upload flipped (flipY), so the top is +v, the way the belt runs.
    g.moveTo(10, 88);
    g.lineTo(32, 40);
    g.lineTo(54, 88);
    g.stroke();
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
  private readonly items = new BeltItems();
  private readonly texture = chevrons();
  private readonly materials = [
    new THREE.MeshStandardMaterial({ map: this.texture, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: "#59606b", roughness: 0.45, metalness: 0.6 }),
  ];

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
      if (known) known.state = s;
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

  /** The curve between two ports, as the server will measure it (null if a machine or port is missing). */
  pathBetween(a: MachineState, aPort: number, b: MachineState, bPort: number): BeltPath | null {
    const A = portEnd(a, aPort, this.world);
    const B = portEnd(b, bPort, this.world);
    return A && B ? beltPath(A, B, this.world) : null;
  }

  /** A loose curve from a port to a point on the ground (the end facing back along the span). */
  pathTo(from: PortEnd, x: number, y: number, z: number): BeltPath {
    const l = Math.hypot(x - from.x, z - from.z) || 1;
    return beltPath(from, { x, y, z, dx: -(x - from.x) / l, dz: -(z - from.z) / l }, this.world);
  }

  update(dt: number) {
    this.hangWaiting();
    this.texture.offset.y -= (BELT.SPEED * dt) / TILE;
    this.items.update(dt, (id) => {
      const b = this.laid.get(id);
      return b && { path: b.path, length: b.state.length };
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

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.from);
      const b = this.machine(s.to);
      const path = a && b ? this.pathBetween(a, s.fromPort, b, s.toPort) : null;
      if (!path) continue;
      const mesh = new THREE.Mesh(beltGeometry(path, this.world), this.materials);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.laid.set(id, { state: s, path, mesh });
      this.waiting.delete(id);
    }
  }
}
