import * as THREE from "three";
import type { PortEnd } from "../../shared/rules/beltCurve";

const AMBER = new THREE.Color("#ff9f2e");
const CYAN = new THREE.Color("#4fe0ff");
const INLET = new THREE.TorusGeometry(0.23, 0.054, 6, 20);
const GEO = new THREE.OctahedronGeometry(0.2, 0);

/**
 * Glowing beacons on the ports a belt can use while laying belt: amber on
 * inputs, cyan on outputs, bobbing and pulsing, drawn over everything so they
 * show through the machines.
 */
export class PortHighlights {
  readonly group = new THREE.Group();
  private readonly pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private time = 0;

  show(ports: Array<PortEnd & { kind: "in" | "out" }>, dt: number) {
    this.time += dt;
    while (this.pool.length < ports.length) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false });
      const mesh = new THREE.Mesh(GEO, material);
      mesh.renderOrder = 19;
      this.pool.push(mesh);
      this.group.add(mesh);
    }
    this.pool.forEach((mesh, i) => {
      const p = ports[i];
      mesh.visible = !!p;
      if (!p) return;
      const bob = Math.sin(this.time * 3 + i) * 0.08;
      mesh.position.set(p.x + p.dx * 0.5, p.y + 0.45 + bob, p.z + p.dz * 0.5);
      mesh.geometry = p.kind === "in" ? INLET : GEO;
      mesh.rotation.y = p.kind === "in" ? Math.atan2(p.dx, p.dz) : this.time * 1.5;
      mesh.material.color.copy(p.kind === "in" ? AMBER : CYAN);
      mesh.material.opacity = 0.55 + 0.35 * Math.sin(this.time * 5 + i);
    });
  }

  hide() {
    for (const m of this.pool) m.visible = false;
  }
}
