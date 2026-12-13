import * as T from "three";
import { WORLD } from "../../shared/data/constants";
import { toWorld } from "../../shared/data/structures";
import { altOf, HOVER, isHover, PODS } from "../../shared/vehicles/hover";
import type { RoverState } from "../../shared/vehicles/rover";
import type { Road } from "../../shared/vehicles/roverPhysics";
import { release } from "../audio/feel/mix";
import { ParticleCloud } from "../machines/fx/ParticleCloud";
import type { ToolDeps } from "../session/tools";

const dirt = { meadow: 0xaf946b, tundra: 0xd3edff, arid: 0xe19152, toxic: 0x916b98 };
const SPRAY = new T.Color(0.82, 0.93, 1);

export class RoverFx {
  private dust = new ParticleCloud(96, "smoke");
  private timer = 0;
  private engine?: { osc: OscillatorNode; gain: GainNode; pan: PannerNode };
  constructor(private d: ToolDeps) {
    d.stage.add(this.dust.mesh);
  }
  idle(dt: number) {
    this.dust.update(dt, 0.3, 0);
    if (this.engine) {
      this.engine.osc.stop();
      this.engine.osc.disconnect();
      this.engine.gain.disconnect();
      this.engine.pan.disconnect();
      this.engine = undefined;
    }
  }
  /** What a hover's field kicks up under its pods: spray over water, dust over land, less the higher it flies. */
  private wake(r: RoverState, road: Road) {
    const alt = altOf(r);
    const pace = Math.min(1, Math.abs(r.speed) / HOVER.TOP);
    if (alt > 3.5 || (r.driver === null && Math.random() > 0.15)) return;
    const wet = road.world.height(r.x, r.z) < WORLD.SEA_LEVEL;
    const color = wet ? SPRAY : new T.Color(dirt[this.d.scene.world.biome.at(r.x, r.z)]);
    for (const [a, b] of PODS) {
      const [x, z] = toWorld({ ...r, rot: r.yaw }, a * 1.15, b);
      const out = {
        vx: Math.sign(a) * (0.8 + pace * 2.4),
        vz: (Math.random() - 0.5) * 1.5,
        vy: wet ? 1.6 + pace * 2 : 0.5,
      };
      const size = { from: wet ? 0.22 : 0.3, to: wet ? 1.1 : 1.9, life: wet ? 0.7 : 1.1 };
      const fade = { a: ((wet ? 0.5 : 0.2) * (0.35 + pace)) / (1 + alt * 0.5), lift: wet ? -4 : 0.25, drag: 0.6 };
      this.dust.emit({ x, z, y: r.y - alt + 0.15, ...out, ...size, r: color.r, g: color.g, b: color.b, ...fade });
    }
  }
  update(dt: number, road: Road) {
    this.timer += dt;
    let nearest = 45,
      active: RoverState | undefined;
    for (const r of road.rovers) {
      if (r.driver === null) continue;
      const dist = Math.hypot(r.x - this.d.player.pos.x, r.z - this.d.player.pos.z);
      if (dist < nearest) {
        nearest = dist;
        active = r;
      }
      if (isHover(r)) {
        if (dist < 70 && this.timer >= 0.045) this.wake(r, road);
        continue;
      }
      if (dist > 50 || Math.abs(r.speed) < 2 || this.timer < 0.045 || r.y - road.world.height(r.x, r.z) > 0.32)
        continue;
      const color = new T.Color(dirt[this.d.scene.world.biome.at(r.x, r.z)]);
      for (const x0 of [-1, 1]) {
        const [x, z] = toWorld({ ...r, rot: r.yaw }, x0, 1.55);
        this.dust.emit({
          x,
          z,
          y: r.y + 0.18,
          vx: x0 * 0.4,
          vy: 0.6,
          vz: 0,
          life: 0.98,
          from: 0.28,
          to: 1.68,
          r: color.r,
          g: color.g,
          b: color.b,
          a: r.braking ? 0.53 : 0.23,
          lift: 0.2,
          drag: 0.5,
        });
      }
    }
    if (this.timer >= 0.045) this.timer = 0;
    const bus = this.d.audio.bus();
    if (!active || !bus) return this.idle(dt);
    this.dust.update(dt, 0.3, 0);
    const ctx = bus.ctx;
    if (!this.engine) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        pan = ctx.createPanner();
      pan.refDistance = 3;
      osc.type = "triangle";
      gain.gain.value = 0;
      osc.connect(gain).connect(pan).connect(bus.master);
      release(osc, gain, pan);
      osc.start();
      this.engine = { osc, gain, pan };
    }
    const { osc, gain, pan } = this.engine;
    const rpm = Math.abs(active.speed);
    pan.positionX.value = active.x;
    pan.positionY.value = active.y + 1;
    pan.positionZ.value = active.z;
    const hum = isHover(active); // a smooth rising whine instead of an engine's growl
    osc.type = hum ? "sine" : "triangle";
    osc.frequency.setTargetAtTime(hum ? 96 + rpm * 6.5 : 55 + rpm * 9, ctx.currentTime, 0.09);
    gain.gain.setTargetAtTime((hum ? 0.03 : 0.015) + rpm * (hum ? 0.0016 : 0.003), ctx.currentTime, 0.09);
  }
}
