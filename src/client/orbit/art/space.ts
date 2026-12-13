import * as T from "three";
import { ITEMS } from "../../../shared/data/items";
import type { Pilot, rocks, State } from "../../../shared/orbit/model";
import { disposeTree } from "../../campaign/finale/model";
import { miningDrone, telemetry } from "./instruments";
import { aurora } from "./ship";
import { cosmos } from "./sky";
import { extension, station } from "./station";
export class Space {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(74, 1, 0.04, 1100);
  sky = cosmos();
  base = station();
  shuttle = aurora();
  lamp = new T.PointLight(0xd4faff, 0, 25);
  expansion = new T.Group();
  private key = "";
  private drones: T.Mesh[] = [];
  constructor(readonly belt: ReturnType<typeof rocks>) {
    const sun = new T.DirectionalLight(0xffedcf, 3.1);
    sun.position.set(20, 22, 9);
    this.scene.add(
      sun,
      new T.HemisphereLight(0x96caff, 0x524083, 1.4),
      this.sky,
      this.base.root,
      this.lamp,
      this.expansion,
      this.shuttle.root,
    );
    for (const r of belt) {
      const geo = new T.IcosahedronGeometry(r.radius, 3);
      const pos = geo.attributes.position!;
      for (let i = 0; i < pos.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(pos, i);
        v.multiplyScalar(
          0.95 +
            0.079 * Math.sin(v.x * 0.76) * Math.cos(v.z * 0.64) * Math.sin(v.y * 0.8) +
            0.075 * Math.sin(v.z * 0.53 + r.id),
        );
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      const rock = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: new T.Color(ITEMS[r.ore].color).multiplyScalar(0.42), flatShading: true }),
      );
      rock.position.copy(r);
      const gems = new T.InstancedMesh(
        new T.OctahedronGeometry(0.7),
        new T.MeshStandardMaterial({
          color: ITEMS[r.ore].color,
          emissive: ITEMS[r.ore].color,
          emissiveIntensity: 0.44,
        }),
        16,
      );
      for (let j = 0; j < 16; j++) {
        const v = new T.Vector3(Math.sin(j * 13), Math.cos(j * 83), Math.cos(j * 43)).setLength(r.radius * 0.94);
        gems.setMatrixAt(j, new T.Matrix4().makeTranslation(v));
      }
      rock.add(gems);
      this.scene.add(rock);
    }
  }
  update(s: State, p: Pilot, time: number, light: boolean) {
    telemetry(s, this.base.panels);
    this.sky.position.copy(this.camera.position);
    this.sky.material.uniforms.time!.value = time;
    this.lamp.position.copy(this.camera.position);
    this.lamp.intensity = light ? 150 : 0;
    for (const { door, s, i } of this.base.doors) {
      const near = Math.hypot(p.x + 15 * Math.sin((i * Math.PI) / 2), p.y, p.z + 15 * Math.cos((i * Math.PI) / 2)) < 5;
      door.position.x = T.MathUtils.lerp(door.position.x, s * (near ? 3 : 1), 0.13);
    }
    const key = s.pieces.map((b) => [b.kind, b.x, b.z, b.rot].join()).join(";");
    if (key !== this.key) {
      this.key = key;
      disposeTree(this.expansion);
      this.expansion.clear();
      this.scene.add(this.expansion);
      this.drones = [];
      for (const b of s.pieces) {
        const model = extension(b);
        if (b.remote) {
          const rock = this.belt[b.target]!;
          model.position.y = rock.y + rock.radius;
        }
        this.expansion.add(model);
        if (b.kind === "extractor") {
          const drone = miningDrone();
          this.expansion.add(drone);
          this.drones.push(drone);
        }
      }
    }
    s.pieces
      .filter((b) => b.kind === "extractor")
      .forEach((b, i) => {
        const r = this.belt[b.target]!;
        this.drones[i]!.position.set(b.remote ? 0 : b.x, 6.8, b.remote ? -16 : b.z).lerp(
          new T.Vector3(r.x, r.y + r.radius + 3, r.z),
          0.5 * (1 - Math.cos(b.cycle * Math.PI * 2)),
        );
      });
  }
}
