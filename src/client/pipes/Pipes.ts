import * as THREE from "three";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import type { BeltPath, Heightfield } from "../../shared/rules/beltCurve";
import { pipePath } from "../../shared/rules/pipes";
import { PIPE_R, pipeGeometry } from "./pipeGeometry";

interface Laid {
  state: PipeState;
  path: BeltPath;
  mesh: THREE.Mesh;
}

const _c = new THREE.Vector3();

/**
 * Water pipes in the world (server state), each drawn along the curve the
 * server measured (shared pipePath). Their blue rings glow and pulse while
 * water flows. A pipe waits to be drawn until both its machines are placed.
 */
export class Pipes {
  readonly group = new THREE.Group();
  readonly laid = new Map<number, Laid>();
  private readonly waiting = new Map<number, PipeState>();
  private readonly steel = new THREE.MeshStandardMaterial({ color: "#9aa3ae", roughness: 0.32, metalness: 0.75 });
  private readonly dry = new THREE.MeshStandardMaterial({ color: "#2b5d82", roughness: 0.4, metalness: 0.3 });
  private readonly wet = new THREE.MeshStandardMaterial({
    color: "#2d7fc0",
    emissive: "#4da6e8",
    emissiveIntensity: 1.4,
    roughness: 0.35,
    metalness: 0.2,
  });
  private time = 0;

  constructor(
    private readonly world: Heightfield,
    private readonly machine: (id: number) => MachineState | undefined,
  ) {}

  /** Every pipe, as the rules see them. */
  *states(): Iterable<PipeState> {
    for (const p of this.laid.values()) yield p.state;
    yield* this.waiting.values();
  }

  /** Pipes with an end on machine `id`. */
  of(id: number): PipeState[] {
    return [...this.states()].filter((p) => p.a === id || p.b === id);
  }

  set(list: PipeState[]) {
    for (const s of list) {
      const known = this.laid.get(s.id);
      if (known) {
        known.state = s;
        known.mesh.material = this.materials(s);
      } else this.waiting.set(s.id, s);
    }
    this.hangWaiting();
  }

  remove(ids: number[]) {
    for (const id of ids) {
      const p = this.laid.get(id);
      if (p) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
      }
      this.laid.delete(id);
      this.waiting.delete(id);
    }
  }

  update(dt: number) {
    this.hangWaiting();
    this.time += dt;
    this.wet.emissiveIntensity = 1.1 + 0.5 * Math.sin(this.time * 3.2);
  }

  /** The pipe passing within 0.7 m of the ray, nearest along it (up to `reach`). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): PipeState | null {
    let best: PipeState | null = null;
    let bestT = reach;
    for (const p of this.laid.values()) {
      for (const q of p.path.points) {
        const t = (q.x - o.x) * d.x + (q.y - o.y) * d.y + (q.z - o.z) * d.z;
        if (t < 0 || t > bestT) continue;
        _c.copy(o).addScaledVector(d, t);
        if (Math.hypot(q.x - _c.x, q.y - _c.y, q.z - _c.z) < PIPE_R + 0.5) {
          bestT = t;
          best = p.state;
        }
      }
    }
    return best;
  }

  private materials(s: PipeState): THREE.Material[] {
    return [this.steel, s.flow > 0 ? this.wet : this.dry];
  }

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.a);
      const b = this.machine(s.b);
      const path = a && b ? pipePath(a, b, this.world) : null;
      if (!path) continue;
      const mesh = new THREE.Mesh(pipeGeometry(path, this.world), this.materials(s));
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.laid.set(id, { state: s, path, mesh });
      this.waiting.delete(id);
    }
  }
}
