import * as THREE from "three";
import { type BeltTier, beltTier } from "../../shared/data/ports";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { type Obstructed, overlap } from "../../shared/routing/beltCollision";
import { type RouteStyle, routePath } from "../../shared/routing/route";
import { type BeltPath, beltPath, type Heightfield, type PortEnd } from "../../shared/rules/beltCurve";
import { flowSpeed, portEnd } from "../../shared/rules/belts";
import { BeltLooks } from "../gravity/conduit/beltLooks";
import { queued, switchBand } from "../gravity/conduit/beltMotion";
import { CONDUIT, conduitGeometry } from "../gravity/conduit/conduitGeometry";
import { AO_LAYER } from "../render/post/receiveAo";
import { BeltItems } from "./BeltItems";
import { beltGeometry } from "./beltGeometry";

interface Laid {
  state: BeltState;
  path: BeltPath;
  /** The state's tier and whether it crawls, kept beside the path so the player can ride it (beltRide). */
  tier: BeltTier;
  slow?: boolean;
  stopped: boolean;
  delay: number;
  mesh: THREE.Mesh;
}

// Allow one 300 ms server batch plus jitter. Saturated lines may look packed for one tick.
const STOP_DELAY = 0.48;
const _closest = { x: 0, y: 0, z: 0 };

/**
 * Conveyor belts in the world (server state): each drawn along the same curve
 * the server measured (shared beltCurve), its band scrolling at belt speed,
 * and the items riding them (BeltItems). A gravitational conduit (tier 3) is an open channel of hoops instead of a
 * band (gravity/conduit/conduitGeometry.ts), its items floating over it. A belt waits to be drawn until both
 * its machines are placed.
 */
export class Belts {
  readonly group = new THREE.Group();
  readonly laid = new Map<number, Laid>();
  private readonly waiting = new Map<number, BeltState>();
  readonly items = new BeltItems();
  private readonly looks = new BeltLooks();

  constructor(
    private readonly world: Heightfield,
    private readonly machine: (id: number) => MachineState | undefined,
  ) {
    this.group.add(this.items.group);
  }

  obstruction(skip?: number): Obstructed {
    return (path, ends) => {
      for (const b of this.laid.values()) if (b.state.id !== skip && overlap(path, ends, b.path, b.state)) return true;
      return false;
    };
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
      if (known) this.restyle(known, s);
      else this.waiting.set(s.id, s);
      this.items.sync(s.id, s.items, s.length);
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
    this.looks.update(dt);
    for (const b of this.laid.values()) {
      if (b.delay <= 0) continue;
      b.delay = Math.max(0, b.delay - dt);
      if (!b.delay) {
        b.stopped = true;
        switchBand(b.mesh.geometry, this.looks.materials(b.state)[0] as THREE.MeshStandardMaterial, true);
        b.mesh.material = this.looks.materials(b.state, true);
      }
    }
    this.items.update(dt, (id) => {
      const b = this.laid.get(id);
      const lift = b?.tier === 3 ? CONDUIT.FLOAT : 0;
      return b && { path: b.path, length: b.state.length, speed: flowSpeed(b.state), lift };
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

  /** A belt keeps its curve under a new state: upgraded, it changes shape; a conduit that lost its anchor dims. */
  private restyle(b: Laid, s: BeltState) {
    const tier = beltTier(s.tier);
    if ((b.tier === 3) !== (tier === 3)) {
      b.mesh.geometry.dispose();
      b.mesh.geometry = (tier === 3 ? conduitGeometry : beltGeometry)(b.path, this.world);
    }
    const full = queued(s);
    const stopped = b.stopped && full && b.state.items[0]?.id === s.items[0]?.id;
    b.delay = full && !stopped ? STOP_DELAY : 0;
    if (b.stopped !== stopped && tier !== 3) {
      switchBand(b.mesh.geometry, this.looks.materials(s)[0] as THREE.MeshStandardMaterial, stopped);
    }
    if (b.tier !== tier || !b.slow !== !s.slow || b.stopped !== stopped)
      b.mesh.material = this.looks.materials(s, stopped);
    b.stopped = stopped;
    Object.assign(b, { state: s, tier, slow: s.slow });
  }

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.from);
      const b = this.machine(s.to);
      const path = a && b ? this.pathBetween(a, s.fromPort, b, s.toPort, s.style) : null;
      if (!path) continue;
      const tier = beltTier(s.tier);
      const stopped = false;
      const mesh = new THREE.Mesh(
        (tier === 3 ? conduitGeometry : beltGeometry)(path, this.world),
        this.looks.materials(s, stopped),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.layers.enable(AO_LAYER);
      this.group.add(mesh);
      this.laid.set(id, { state: s, path, tier, slow: s.slow, mesh, stopped, delay: queued(s) ? STOP_DELAY : 0 });
      this.waiting.delete(id);
    }
  }
}
