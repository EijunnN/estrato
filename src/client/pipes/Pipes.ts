import * as THREE from "three";
import { pipeRadius } from "../../shared/hydraulics/lines";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { FLUIDS } from "../../shared/refining/fluids";
import type { BeltPath, Heightfield } from "../../shared/rules/beltCurve";
import { pipePath } from "../../shared/rules/pipes";
import { applyIndustrial } from "../materials/industrialMaterial";
import { AO_LAYER } from "../render/post/receiveAo";
import { pipeGeometry } from "./pipeGeometry";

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
  private readonly junctions = new Map<number, { mesh: THREE.Mesh; links: number }>();
  private readonly casing = new THREE.DodecahedronGeometry(0.79);
  private readonly armor = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.46, roughness: 0.36 });
  private readonly active = ring("#53efff", "#00edff");
  private readonly idle = ring("#22818b", "#043941");
  private readonly polished = new THREE.MeshStandardMaterial({ color: 0xc2d5ee, roughness: 0.27, metalness: 0.62 });
  private readonly ceramic = new THREE.MeshStandardMaterial({ color: 0xf2eee3, roughness: 0.36, metalness: 0.35 });
  private readonly brass = new THREE.MeshStandardMaterial({ color: 0xff870f, roughness: 0.42, metalness: 0.38 });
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
    const list: PipeState[] = [];
    for (const p of this.states()) if (p.a === id || p.b === id) list.push(p);
    return list;
  }

  set(list: PipeState[]) {
    for (const s of list) {
      if (this.laid.get(s.id)?.state.grade !== s.grade && this.laid.has(s.id)) this.remove([s.id]);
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
        if (p.state.grade === 4)
          for (const end of [p.state.a, p.state.b]) {
            const hub = this.junctions.get(end);
            if (hub && --hub.links === 0) {
              this.group.remove(hub.mesh);
              this.junctions.delete(end);
            }
          }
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
    this.active.emissiveIntensity = 1.5 + 0.35 * Math.sin(this.time * 3.2);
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
        if (Math.hypot(q.x - _c.x, q.y - _c.y, q.z - _c.z) < pipeRadius(p.state.grade) + 0.5) {
          bestT = t;
          best = p.state;
        }
      }
    }
    return best;
  }

  private materials(s: PipeState): THREE.Material[] {
    if (s.grade === 4) return [this.armor, s.flow > 0 ? this.active : this.idle];
    const body = s.grade === 3 ? this.ceramic : s.grade === 2 ? this.polished : this.steel;
    const band = s.grade === 3 ? this.brass : this.dry.water;
    if (!s.fluid) return [body, this.empty, band];
    return [body, s.flow > 0 ? this.wet[s.fluid] : this.dry[s.fluid], band];
  }

  private join(id: number, p: { x: number; y: number; z: number }) {
    const hub = this.junctions.get(id);
    if (hub) {
      hub.links++;
      return;
    }
    const mesh = new THREE.Mesh(this.casing, this.ceramic);
    mesh.position.copy(p);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(AO_LAYER);
    this.group.add(mesh);
    this.junctions.set(id, { mesh, links: 1 });
  }
  private hangWaiting() {
    for (const [id, s] of this.waiting) {
      const a = this.machine(s.a);
      const b = this.machine(s.b);
      const path = a && b ? (pipePath(a, b, this.world, s.style, s) ?? pipePath(a, b, this.world, undefined, s)) : null;
      if (!path) continue;
      const hubs = { a: a?.type === "pipe_support", b: b?.type === "pipe_support" };
      if (s.grade === 4) {
        if (hubs.a) this.join(s.a, path.points[0]!);
        if (hubs.b) this.join(s.b, path.points[path.points.length - 1]!);
      }
      const mesh = new THREE.Mesh(pipeGeometry(path, this.world, hubs, s.grade), this.materials(s));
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
