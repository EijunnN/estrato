import * as THREE from "three";
import { MACHINES } from "../../../shared/data/machines";
import { outlets, slotTaken } from "../../../shared/hydraulics/lines";
import type { MachineState, PipeState } from "../../../shared/net/protocol";
import { fluidRole } from "../../../shared/refining/fluids";
import type { Heightfield } from "../../../shared/rules/beltCurve";
import { pipeEnd } from "../../../shared/rules/pipes";
import type { Machines } from "../../machines/Machines";

export function pickPort(
  world: Heightfield,
  machines: Iterable<MachineState>,
  o: THREE.Vector3,
  d: THREE.Vector3,
  reach: number,
  hit?: { machine: MachineState; t: number } | null,
  list: PipeState[] = [],
) {
  let best = Infinity;
  let result: { machine: MachineState; slot: number } | undefined;
  for (const m of machines) {
    if (Math.abs(m.x - o.x) > reach + 13 || Math.abs(m.z - o.z) > reach + 13) continue;
    const ports = outlets(m.type);
    if (ports.length < 2) continue;
    for (let i = 0; i < ports.length; i++) {
      if (m.type === "pipe_rack" && (i % 2 === 0 ? slotTaken(m.id, i, list) : !slotTaken(m.id, i - 1, list))) continue;
      const p = pipeEnd(m, world, m, i)!;
      const v = new THREE.Vector3(p.x, p.y, p.z).sub(o);
      const depth = v.dot(d);
      if (depth <= 0 || depth > reach || (hit && hit.machine.id !== m.id && depth > hit.t)) continue;
      const miss = v.addScaledVector(d, -depth).length();
      const score = depth + miss * 6;
      if (miss <= 0.62 && score < best) {
        best = score;
        result = { machine: m, slot: i };
      }
    }
  }
  return result;
}

export class PortAim {
  readonly group = new THREE.Group();
  private readonly geometry = new THREE.TorusGeometry(0.44, 0.038, 6, 36);
  private readonly rings = Array.from({ length: 6 }, () => {
    const ring = new THREE.Mesh(
      this.geometry,
      new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true }),
    );
    ring.renderOrder = 950;
    this.group.add(ring);
    return ring;
  });
  update(world: Heightfield, machines: Machines, o: THREE.Vector3, d: THREE.Vector3, reach: number, list: PipeState[]) {
    const hit = machines.aimHit(o, d, reach);
    const pick = pickPort(world, machines.footprints(), o, d, reach, hit, list);
    const aimed = pick?.machine ?? hit?.machine ?? null;
    const slot = pick?.slot;
    const count = aimed ? outlets(aimed.type).length : 0;
    this.rings.forEach((ring, i) => {
      ring.visible = false;
      if (!aimed || i >= count) return;
      const used = slotTaken(aimed.id, i, list);

      if (aimed.type === "pipe_rack" && used && slot !== i && !slotTaken(aimed.id, i ^ 1, list)) return;
      const p = pipeEnd(aimed, world, aimed, i)!;
      ring.visible = true;
      ring.position.set(p.x, p.y, p.z);
      ring.rotation.y = aimed.type === "pipe_rack" ? Math.atan2(o.x - p.x, o.z - p.z) : Math.atan2(p.dx, p.dz);
      const dir = MACHINES[aimed.type].fluidPorts?.[i]?.flow ?? fluidRole(aimed.type);
      ring.material.color.set(
        used && count > 1
          ? 0xff3935
          : dir === "in" || dir === "sink"
            ? 0x499bff
            : dir === "out" || dir === "source"
              ? 0x58ffd1
              : 0x30ffff,
      );
      ring.material.opacity = slot === i ? 1 : 0.6;
    });
    return { aimed, slot, busy: !!pick && slotTaken(pick.machine.id, pick.slot, list) };
  }
}
