import * as T from "three";
import { t as say } from "../../shared/i18n/t";
import { FLIGHT, flightPosition, type Pilot, type State } from "../../shared/orbit/model";
import type { Audio } from "../audio/Audio";
import { flare, gold } from "../campaign/finale/model";
import { aurora, launchpad } from "./art/ship";
import type { Space } from "./art/space";
export class Flight {
  surface = launchpad();
  dock = aurora();
  exterior = false;
  private prev = -1;
  private clock = 0;
  private flash = flare(gold);
  private smoke = new T.Group();
  constructor(private stage: T.Scene) {
    stage.add(this.surface.pad, this.dock.root, this.flash, this.smoke);
    const vapor = new T.MeshBasicMaterial({ color: 0xbdd5df, transparent: true, opacity: 0.16, depthWrite: false });
    const geo = new T.SphereGeometry(1, 8, 6);
    for (let i = 0; i < 42; i++) this.smoke.add(new T.Mesh(geo, vapor));
  }
  update(s: State, time: number) {
    const port = s.port;
    this.surface.pad.visible = !!port;
    this.dock.root.visible = this.flash.visible = this.smoke.visible = false;
    if (!port) return;
    this.surface.pad.position.copy(port);
    const t = flightPosition(s);
    const h = Math.max(0, t - 5) ** 2 * 6;
    this.dock.root.visible = s.ship && (!s.up || !!s.time) && t < 17;
    this.dock.root.position.set(port.x, port.y + 0.92 + h, port.z);
    for (const arm of this.surface.arms.children) arm.rotation.y = Math.min(1.35, Math.max(0, t - 2) * 0.52);
    this.dock.door.position.y = 2.24 + Math.max(0, 1 - t) * 2.2;
    const burn = Math.min(1, Math.max(0, t - 3));
    for (const f of this.dock.engines) {
      f.scale.set(4, 4 + burn * 11, 1);
      f.material.uniforms.power!.value = burn;
    }
    if (!s.time || t < 2 || t > 11) return;
    this.flash.visible = this.smoke.visible = true;
    this.flash.position.copy(port).y += 2;
    this.flash.scale.setScalar(54);
    this.flash.material.uniforms.power!.value = Math.exp(-Math.abs(t - 5) * 3);
    this.smoke.position.copy(port);
    this.smoke.children.forEach((m, i) => {
      const d = (time * 0.52 + i * 0.215) % 1,
        a = i * 2.4;
      m.position.set(Math.cos(a) * d * 12, 1 + d * d * 4, Math.sin(a) * d * 12);
      m.scale.setScalar(Math.sin(d * Math.PI) * 3 * burn);
    });
  }
  approach(space: Space, s: State) {
    const t = flightPosition(s),
      u = Math.max(0, (FLIGHT - t) / 17);
    space.shuttle.root.visible = s.ship && t >= 11;
    space.shuttle.plume.visible = u > 0.025;
    space.shuttle.plume.scale.z = 0.98 + 0.018 * Math.sin(t * 41);
    space.shuttle.root.position.set(0, 1 + u * u * 84, 21 + u * u * 365);
    space.shuttle.door.position.y = 2.24 + Math.max(0, 1 - (FLIGHT - t)) * 2.2;
    for (const f of space.shuttle.engines) f.scale.setScalar(8 * Math.min(1, u * 8));
  }
  ride(space: Space, s: State, p: Pilot, audio: Audio, dt: number) {
    const cam = space.camera,
      t = flightPosition(s);
    const surface = t < 11;
    const ship = surface ? this.dock : space.shuttle;

    space.sky.material.uniforms.alt!.value = Math.min(1, 0.16 + (t - 11) / 6);
    ship.screens[0]!.paint("AURORA  /  01", s.up ? "ESTRATO" : say("orbitUi.chartStation"), 1 - s.time / FLIGHT);
    ship.screens[1]!.paint("VECTOR  /  AUTO", `${Math.ceil(s.time)} s`, s.time / FLIGHT);
    cam.position.copy(ship.root.position);
    if (this.exterior) {
      const tilt = T.MathUtils.smoothstep(t, 5, 10) * (1 - T.MathUtils.smoothstep(t, 11, 16));
      cam.position.add(new T.Vector3(9 - 5 * tilt, 6 + 11 * tilt, 13 - 8 * tilt));
      cam.lookAt(ship.root.position);
    } else {
      // Rear passengers get the forward instrument camera above the centre console.
      const rear = p.seat >= 2;
      cam.position.add(
        new T.Vector3((p.seat % 2 ? 1 : -1) * (rear ? 0.16 : 0.65), rear ? 2.75 : 2.69, rear ? -2.26 : -1.96),
      );
      cam.rotation.set(surface ? -0.17 + 0.39 * T.MathUtils.smoothstep(t, 5, 9) : -0.09, 0, 0);
    }
    if (!s.time) return { surface, text: say("orbitUi.flightIdle"), flash: 0 };
    const age = FLIGHT - s.time;
    const sec = Math.floor(age);
    if (this.prev !== sec) {
      this.prev = sec;
      if (sec < 5) audio.tone(329, 0.24, 0.06);
      if (sec === 5) audio.burst({ type: "lowpass", freq: 600, sweepTo: 90, dur: 4, gain: 0.21 });
      const chord = [
        [185, 277, 349, 415],
        [146.83, 220, 277, 330],
        [164.81, 247, 311, 370],
        [138.59, 207.65, 277, 349],
      ][Math.floor(sec / 7)]!;
      if (sec % 7 === 0) for (const hz of chord) audio.tone(hz, 7.8, 0.033, "triangle", undefined, 0, 1.4);
      audio.tone(chord[sec % 4]! * 2, 1.65, 0.027, "sine", undefined, 0.13, 0.12);
    }
    this.clock -= dt;
    if (this.clock <= 0) {
      audio.tone(42 + Math.min(t, 12) * 3, 0.62, 0.055, "sine", undefined, 0, 0.13);
      this.clock = 0.35;
    }
    cam.position.y += Math.sin(age * 80) * Math.exp(-Math.abs(t - 6) * 0.47) * 0.12;
    return {
      surface,
      text: say("orbitUi.flightLine", {
        phase:
          age < 5
            ? `T−0${Math.ceil(5 - age)}`
            : say(s.time < 4 ? "orbitUi.flightDock" : s.up ? "orbitUi.flightReentry" : "orbitUi.flightAscent"),
        s: Math.ceil(s.time),
      }),
      flash: Math.max(0, 1 - Math.abs(t - 11) / 1.35),
    };
  }
  render(gl: T.WebGLRenderer, space: Space, surface: boolean) {
    const cam = space.camera;
    cam.aspect = gl.domElement.clientWidth / gl.domElement.clientHeight;
    cam.updateProjectionMatrix();
    gl.info.reset();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(surface ? this.stage : space.scene, cam);
  }
}
