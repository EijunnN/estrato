import * as T from "three";
import type { Kind } from "../../../shared/orbit/catalog";
import { distance, type Pilot, type Point, type State, step } from "../../../shared/orbit/model";
import { disposeTree } from "../../campaign/finale/model";
import { extension } from "./station";
export class Layout extends T.Group {
  private stamp = "";
  private ink = new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false });
  show(s: State, p: Pilot, q: Point, rotation: number, kind: Kind, paste: boolean) {
    const parts = paste ? s.plan : [{ kind, x: 0, z: 0, rot: 0, target: 0, cycle: 0 }];
    const stamp = parts.map((b) => [b.kind, b.x, b.z, b.rot].join()).join("/");
    if (this.stamp !== stamp) {
      this.stamp = stamp;
      for (const mesh of [...this.children]) disposeTree(mesh);
      this.ink = new T.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false });
      for (const part of parts) {
        const model = extension(part);
        model.material.dispose();
        const mesh = new T.Mesh(model.geometry, this.ink);
        mesh.position.copy(model.position);
        mesh.quaternion.copy(model.quaternion);
        this.add(mesh);
      }
    }
    this.position.set(q.x, 0.08, q.z);
    this.rotation.y = (-rotation * Math.PI) / 2;
    let color = 0x61ffe5;
    for (const part of parts) {
      const d = step(part.x, part.z, rotation),
        x = q.x + d.x,
        z = q.z + d.z;
      const prior = s.pieces.find((b) => b.x === x && b.z === z);
      if (prior) color = 0xffae52;
      if (
        distance(q, p) > 18 ||
        Math.hypot(x, z) > 42 ||
        Math.max(Math.abs(x), Math.abs(z)) <= 12 ||
        (prior && (paste || !["hull", "glass"].includes(prior.kind) || !["hull", "glass"].includes(kind)))
      ) {
        color = 0xff4462;
        break;
      }
    }
    this.ink.color.set(color);
  }
}
