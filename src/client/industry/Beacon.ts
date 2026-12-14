import * as T from "three";
import type { Session } from "../session/Session";

/** A hollow, rotating industrial crown leaves the Nexus launch corridor clear. */
export class Beacon {
  private root = new T.Group();
  private timer = 0;
  private built = 0;
  private supports(tier: T.Group, metal: T.Material, light: T.Material) {
    const ribs = new T.InstancedMesh(new T.BoxGeometry(0.34, 1, 0.4), metal, 12);
    const trim = new T.InstancedMesh(new T.BoxGeometry(0.36, 1, 0.12), light, 12);
    const profile = [
      [1.65, -13.6],
      [2.4, -11.6],
      [3, -4.5],
      [6, 0],
    ] as const;
    for (let k = 0; k < 4; k++) {
      const turn = new T.Matrix4().makeRotationY(Math.PI * (0.25 + k * 0.5));
      for (let j = 0; j < 3; j++) {
        const [x, y] = profile[j]!,
          [u, v] = profile[j + 1]!;
        const length = Math.hypot(u - x, v - y);
        const m = new T.Matrix4().makeRotationZ(-Math.atan2(u - x, v - y));
        m.setPosition((x + u) / 2, (y + v) / 2, 0).premultiply(turn);
        ribs.setMatrixAt(k * 3 + j, m.clone().scale(new T.Vector3(1, length + 0.12, 1)));
        trim.setMatrixAt(k * 3 + j, m.scale(new T.Vector3(1, length * 0.85, 1)));
      }
    }
    const collar = new T.Mesh(new T.TorusGeometry(2.4, 0.24, 6, 48), metal);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -11.6;
    tier.add(ribs, trim, collar);
  }
  private addTier(i: number) {
    const tier = new T.Group(),
      radius = 6 + i * 1.25;
    const metal = new T.MeshStandardMaterial({ color: 0x516b82, metalness: 0.7, roughness: 0.36 });
    const light = new T.MeshBasicMaterial({ color: i === 4 ? new T.Color(4, 1.7, 0.3) : new T.Color(0.14, 1.7, 2.3) });
    const rim = new T.Mesh(new T.TorusGeometry(radius, 0.16, 6, 80), metal);
    rim.rotation.x = Math.PI / 2;
    const halo = new T.Mesh(new T.TorusGeometry(radius, 0.045, 4, 80), light);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.19;
    if (i === 0) this.supports(tier, metal, light);
    if (i === 4) {
      const glow = new T.MeshBasicMaterial({
        color: 0xffba54,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const beam = new T.Mesh(new T.CylinderGeometry(0.24, 0.65, 88, 12, 1, true), glow);
      beam.position.y = 27;
      tier.add(beam);
    }
    const fins = new T.InstancedMesh(new T.BoxGeometry(0.65, 1.15, 1.3), metal, 12);
    const strips = new T.InstancedMesh(new T.BoxGeometry(0.67, 0.19, 1.34), light, 12);
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const m = new T.Matrix4().makeRotationY(a);
      m.setPosition(radius * Math.cos(a), 0, -radius * Math.sin(a));
      fins.setMatrixAt(k, m);
      strips.setMatrixAt(k, m);
    }
    tier.add(rim, halo, fins, strips);
    tier.position.y = 16 + i * 1.5;
    this.root.add(tier);
    this.built++;
  }
  update(s: Session, dt: number) {
    const level = Math.min(5, s.industry?.step ?? 0);
    if (!level) return;
    if (!this.built) s.machines.group.add(this.root);
    while (this.built < level) this.addTier(this.built);
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 1;
      this.root.visible = false;
      for (const p of s.machines.placed.values()) {
        if (p.state.type !== "nexus") continue;
        this.root.visible = true;
        this.root.position.copy(p.view.group.position);
        break;
      }
    }
    this.root.children.forEach((tier, i) => {
      if (i) tier.rotation.y += (dt * (i % 2 ? -1 : 1) * 0.12) / (i + 1);
    });
  }
}
