import * as T from "three";
import { HOVER, isHover, stepHover } from "../../shared/vehicles/hover";
import { energy, type RoverState, TANK, units } from "../../shared/vehicles/rover";
import { type Road, stepRover } from "../../shared/vehicles/roverPhysics";
import type { Input } from "../core/Input";
import type { HoloMenu } from "../holo/HoloMenu";
import type { ToolDeps } from "../session/tools";

const KEYS = "C cámara · L faros · H bocina · F carga · E bajar";
const HOVER_KEYS = "SHIFT turbo · ESPACIO freno · R / Z altura · ";

export class Drive {
  private cockpit = false;
  private chase = new T.Vector3();
  private hud = document.createElement("div");
  private timer = 0;
  private dirty = false;
  exiting = false;
  private pan = 0;
  private tilt = 0;
  constructor(private d: ToolDeps) {
    this.hud.id = "drive";
    this.hud.hidden = true;
    this.hud.innerHTML = "<strong></strong><span></span><div><i></i></div><small></small>";
    document.querySelector("#hud")?.append(this.hud);
  }
  reset() {
    this.hud.hidden = true;
    this.exiting = false;
    this.timer = 0;
    this.dirty = false;
    this.chase.set(0, 0, 0);
    this.pan = this.tilt = 0;
  }
  update(r: RoverState, road: Road, input: Input, dt: number, menu: HoloMenu) {
    const { camera, player, net } = this.d,
      id = r.id;
    const active = !menu.isOpen && input.locked && !this.exiting;
    if (active) {
      if (input.pressed("crouch")) {
        this.cockpit = !this.cockpit;
        this.tilt = this.pan = 0;
      }
      if (input.pressed("light")) net.send({ t: "rover_lights", id, on: !r.lights });
      if (input.pressed("holster")) net.send({ t: "rover_horn", id });
      if (input.pressed("interact")) {
        this.exiting = true;
        net.send({ t: "rover_exit" });
      }
      if (input.pressed("inspect") && !r.speed) menu.openMachine(-id);
      const [dx, dy] = input.consumeLook();
      this.pan = T.MathUtils.clamp(this.pan - dx, -1.55, 1.55);
      this.tilt = T.MathUtils.clamp(this.tilt - dy, -0.42, 0.42);
      if (Math.abs(r.speed) > 2 && !dx) this.pan *= Math.exp(-dt * 2);
    }
    const key = (a: Parameters<Input["down"]>[0]) => Number(active && input.down(a));
    const gas = key("forward") - key("back"),
      turn = key("left") - key("right");
    const fuel = energy(r),
      hov = isHover(r),
      lift = key("rotate") - key("zoop");
    const fly = { gas, turn, lift, brake: !!key("jump"), boost: !!key("sprint") };
    if (!fuel) r.speed = 0;
    if (!this.exiting && fuel && (gas || turn || lift || r.speed || Math.abs(r.steer) > 0.01 || r.braking)) {
      const n = Math.ceil(dt * 60);
      const old = { speed: r.speed, steer: r.steer, braking: r.braking, alt: r.alt };
      const step = (t: number) => (hov ? stepHover(r, road, t, fly) : stepRover(r, road, t, gas, turn, fly.brake));
      for (let i = 0; i < n; i++) if (step(dt / n)) break;
      const moved = old.speed || r.speed || old.alt !== r.alt || old.braking !== r.braking;
      this.dirty ||= !!moved || Math.abs(old.steer - r.steer) > 0.001;
    }
    this.timer += dt;
    if (!this.exiting && this.timer >= 0.06 && this.dirty) {
      const { x, y, z, yaw, pitch, roll, speed, steer, braking, alt } = r;
      net.send({ t: "rover_drive", id, x, y, z, yaw, pitch, roll, speed, steer, braking, alt });
      this.timer = 0;
      this.dirty = false;
    }
    player.pos.set(r.x, r.y, r.z);
    player.prevPos.copy(player.pos);
    player.vel.set(0, 0, 0);
    player.yaw = r.yaw + this.pan;
    player.pitch = 0;
    if (this.cockpit) {
      camera.rotation.set(r.pitch + this.tilt - 0.04, player.yaw, r.roll, "YXZ");
      camera.position
        .set(0, 1.77, -0.38)
        .applyEuler(new T.Euler(r.pitch, r.yaw, r.roll, "YXZ"))
        .add(player.pos);
    } else {
      const target = new T.Vector3(0, 0, hov ? 8 + Math.abs(r.speed) * 0.07 : 7)
        .applyEuler(new T.Euler(0.34 + this.tilt, player.yaw, 0, "YXZ"))
        .add(player.pos);
      target.y = Math.max(road.world.height(target.x, target.z) + 1, r.y + 4.5 - this.tilt * 6);
      this.chase.lerp(target, this.chase.lengthSq() ? 1 - Math.exp(-dt * 9) : 1);
      camera.position.copy(this.chase);
      camera.lookAt(r.x, r.y + 1.25, r.z);
    }
    this.hud.hidden = menu.isOpen;
    this.hud.querySelector("strong")!.textContent = `${Math.round(Math.abs(r.speed) * 3.6)} km/h`;
    this.hud.querySelector("span")!.textContent =
      (r.lights ? "◉ L  " : "") + (fuel ? `${Math.ceil(fuel)} MJ` : hov ? "SIN CARGA" : "F · REPOSTAR");
    const level = hov ? r.fuelMJ / HOVER.TANK : (units(r.fuel) + Number(r.fuelMJ > 0)) / (TANK + 1);
    this.hud.querySelector("i")!.style.width = `${100 * level}%`;
    this.hud.querySelector("small")!.textContent = (hov ? HOVER_KEYS : "") + KEYS;
  }
}
