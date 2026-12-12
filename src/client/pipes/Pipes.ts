import * as THREE from "three";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { FLUIDS } from "../../shared/refining/fluids";
import type { BeltPath, Heightfield } from "../../shared/rules/beltCurve";
import { pipePath } from "../../shared/rules/pipes";
import { applyIndustrial } from "../materials/industrialMaterial";
import { AO_LAYER } from "../render/post/receiveAo";
import { PIPE_R, pipeGeometry } from "./pipeGeometry";

interface Laid {
  state: PipeState;
  path: BeltPath;
  mesh: THREE.Mesh;
}

const _c = new THREE.Vector3();

/**
 * Pipes in the world (server state), each drawn along the curve the server
 * measured (shared pipePath). Their rings take the color of the fluid (cyan
 * water, acid-green gas, grey while empty) and glow and pulse while it flows. A pipe waits to be drawn until both its machines are placed.
 */
export class Pipes {
  readonly group = new THREE.Group();
  readonly laid = new Map<number, Laid>();
  private readonly waiting = new Map<number, PipeState>();
  private readonly steel = applyIndustrial(
    new THREE.MeshStandardMaterial({ color: "#9aa3ae", roughness: 0.3, metalness: 0.8 }),
    2.2,
  );
  /** Rings and stripe by what the network carries: grey empty, cyan water, acid-green gas; lit while it flows. */
  private readonly empty = new THREE.MeshStandardMaterial({ color: "#5d6670", roughness: 0.45, metalness: 0.4 });
  private readonly dry = { water: ring("#2b6f8f"), gas: ring("#4f7a1c") };
  private readonly wet = { water: ring("#2d9fd0", FLUIDS.water.color), gas: ring("#6fae1e", FLUIDS.gas.color) };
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
    const glow = 1.1 + 0.5 * Math.sin(this.time * 3.2);
    this.wet.water.emissiveIntensity = this.wet.gas.emissiveIntensity = glow;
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
    if (!s.fluid) return [this.steel, this.empty];
    return [this.steel, s.flow > 0 ? this.wet[s.fluid] : this.dry[s.fluid]];
  }

  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.a);
      const b = this.machine(s.b);
      const path = a && b ? (pipePath(a, b, this.world, s.style) ?? pipePath(a, b, this.world)) : null;
      if (!path) continue;
      const hubs = { a: a?.type === "pipe_support", b: b?.type === "pipe_support" };
      const mesh = new THREE.Mesh(pipeGeometry(path, this.world, hubs), this.materials(s));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.layers.enable(AO_LAYER);
      this.group.add(mesh);
      this.laid.set(id, { state: s, path, mesh });
      this.waiting.delete(id);
    }
  }
}

/** A ring material of `color`, lit with `glow` when given (a pipe with fluid flowing). */
function ring(color: string, glow?: string) {
  const lit = glow ? { emissive: glow, emissiveIntensity: 1.4 } : {};
  return new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.25, ...lit });
}
