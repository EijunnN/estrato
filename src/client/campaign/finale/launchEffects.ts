import * as T from "three";
import { ParticleCloud, puff } from "../../machines/fx/ParticleCloud";
import { flare, gold, ice } from "./model";
import type { Ark } from "./rocketMesh";

const ring = (radius: number, width: number) =>
  new T.Mesh(
    new T.TorusGeometry(radius, width, 6, 80).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({
      color: ice,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  );
export class LaunchEffects {
  private readonly steam = new ParticleCloud(400, "smoke", 0, 0.045);
  private readonly fire = new ParticleCloud(160, "spark", 0, 0.02);
  private readonly lamp = new T.PointLight(0xffb46c, 0, 62, 1.7);
  private readonly flash = flare(gold);
  private readonly pads = [ring(2.8, 0.065), ring(3.4, 0.04), ring(1, 0.012)];
  private readonly p = puff();
  private emitted = 0;
  private readonly axis = new T.Vector3();
  constructor(
    private readonly ark: Ark,
    private readonly base: T.Vector3,
  ) {
    ark.root.add(this.steam.mesh, this.fire.mesh, this.lamp, this.flash, ...this.pads);
    this.lamp.position.copy(base).y += 4;
  }
  private wave() {
    for (let i = 0; i < 120; i++) {
      const a = 2.4 * i,
        x = Math.cos(a),
        z = Math.sin(a),
        speed = 13 + (i % 9);
      this.steam.emit(
        Object.assign(this.p, {
          x: this.base.x + x * 2,
          y: this.base.y + 0.4,
          z: this.base.z + z * 2,
          vx: x * speed,
          vy: (i % 4) * 0.35,
          vz: z * speed,
          life: 4 + (i % 3),
          from: 2,
          to: 11,
          r: 4,
          g: 2.1,
          b: 1.2,
          a: 0.86,
          lift: 0.35,
          drag: 0.46,
        }),
      );
    }
  }
  private exhaust(t: number) {
    const a = this.emitted * 2.4,
      x = Math.cos(a),
      z = Math.sin(a);
    const hot = t > 6;
    const at = hot ? this.ark.carrier.position : this.base;
    const dy = hot ? Math.max(this.base.y + 1, at.y - 6) : this.base.y + 1;
    const altitudeFade = 1 - T.MathUtils.smoothstep(t, 9, 13.8);
    const radius = hot ? 1.5 : 2.4;
    const p = Object.assign(this.p, {
      x: at.x + x * radius,
      y: dy,
      z: at.z + z * radius,
      vx: x * 3,
      vy: hot ? -4 : 1.3,
      vz: z * 3,
      life: hot ? 4 : 2.2,
      from: hot ? 3 : 0.45,
      to: hot ? 15 : 4,
      r: hot ? 5 : 2,
      g: hot ? 2.3 : 2,
      b: hot ? 1 : 2.3,
      a: 0.72 * altitudeFade,
      lift: 2,
      drag: 0.6,
    });
    this.steam.emit(p);
    if (hot)
      this.fire.emit(
        Object.assign(p, { life: 0.85, vy: -9, from: 2, to: 6, r: 3, g: 1, b: 0.1, a: 0.52 * altitudeFade }),
      );
  }
  update(t: number, prev: number, eye: T.Vector3) {
    const lift = t - 6;
    const age = t - 14;
    if (lift >= 0 && prev < 6) this.wave();
    this.pads.forEach((m, i) => {
      m.position.copy(this.base);
      m.position.y += i === 2 ? 0.32 : 0.4 + i * 3.8;
      m.visible = i === 2 ? lift >= 0 && lift < 3 : t < 8;
      m.material.color.copy(ice).lerp(gold, T.MathUtils.smoothstep(t, 2, 5));
      m.material.opacity = i === 2 ? 1 - lift / 3 : Math.min(1, t, 1 - lift * 0.5);
      if (i === 2) m.scale.setScalar(2 + lift * 16);
    });
    this.lamp.intensity = t < 6 ? t * 17 : 1600 * Math.exp(-lift * 1.25);
    const flash = this.flash;
    flash.visible = t > 5.5 && t < 21;
    flash.position.copy(this.ark.carrier.position);
    if (age > 0) flash.position.addScaledVector(this.axis.set(0, 1, 0).applyQuaternion(this.ark.carrier.quaternion), 9);
    flash.lookAt(eye);
    flash.material.uniforms.tint!.value.copy(age > 0.36 ? ice : gold);
    flash.scale.setScalar(age >= 0 ? 63 + 124 * Math.exp(-age * 4) : 21 + 34 * Math.exp(-Math.abs(lift) * 5));
    flash.material.uniforms.power!.value =
      age >= 0 ? 0.51 + 2.7 * Math.exp(-age * 8) : Math.min(1, (t - 5.5) * 2) + 2 * Math.exp(-Math.abs(lift) * 4);
    const dt = Math.min(0.15, t - prev);
    const n = Math.floor(t * 52);
    this.emitted = Math.max(this.emitted, n - 8);
    while (this.emitted < n) {
      this.emitted++;
      if (t > 2 && t < 14) this.exhaust(t);
      if (age > 0 && age < 4) {
        for (const { mesh } of this.ark.lower) {
          const { x, y, z } = mesh.position;
          this.fire.emit(
            Object.assign(this.p, {
              x,
              y,
              z,
              vx: 0,
              vy: -2,
              vz: 0,
              r: 4,
              g: 1,
              b: 0.1,
              a: 0.65,
              from: 3,
              to: 6,
              life: 0.46,
            }),
          );
        }
      }
    }
    this.steam.update(dt, 0.4, 0.15);
    this.fire.update(dt, 0, 0);
  }
}
