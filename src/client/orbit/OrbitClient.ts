import * as T from "three";
import { techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import { initial, pilot, rocks, type View } from "../../shared/orbit/model";
import type { Aura } from "../aura/Aura";
import { lines } from "../aura/lines";
import type { Input } from "../core/Input";
import { RemoteAvatar } from "../remote/RemoteAvatar";
import type { RemotePlayers } from "../remote/RemotePlayers";
import type { Session, Welcome } from "../session/Session";
import { Space } from "./art/space";
import { Controls } from "./controls";
import { Flight } from "./flight";
import { Terminal } from "./terminal";
export class OrbitClient {
  protected v: View;
  protected ui = document.createElement("div");
  protected space?: Space;
  private flight: Flight;
  protected controls: Controls;
  protected time = 0;
  protected last = "";
  private avatars = new Map<number, RemoteAvatar>();
  private notice = "";
  private until = 0;
  private audioIn = 0;
  private previous = "ground";
  private progress = 0;
  constructor(
    protected s: Session,
    protected input: Input,
    w: Welcome,
    stage: T.Scene,
    private remotes: RemotePlayers,
    protected aura: Aura,
  ) {
    this.v = w.orbit ?? { state: initial(), crew: [] };
    this.progress = performance.now();
    this.flight = new Flight(stage);
    this.controls = new Controls(s, input, new Terminal(rocks(w.seed)));
    this.ui.id = "orbital";
    document.body.append(this.ui);
    s.net.on("orbital", (m) => {
      if (!this.v.state.pieces.some((b) => b.kind === "scope") && m.view.state.pieces.some((b) => b.kind === "scope")) {
        aura.announce("discovery");
        this.notice = `AURA · ${lines.discovery}`;
        this.until = this.time + 9;
        for (const [j, hz] of [185, 277, 370, 466, 554].entries())
          s.audio.tone(hz, 3, 0.04, "sine", undefined, j * 0.32, 0.2);
      }
      this.v = m.view;
      this.progress = performance.now();
    });
    s.net.on("phaseLaunched", (m) => {
      if (m.phase === 8) aura.announce("horizon");
    });
    s.net.on("crew", (m) => {
      this.v.crew = m.crew;
    });
    s.net.on("built", (m) => {
      if (!m.ok && this.busy) {
        this.notice = m.reason?.replaceAll("<", "&lt;") ?? t("orbitUi.linkCheck");
        this.until = this.time + 3;
      }
    });
  }
  get modules() {
    return this.v.state.pieces.length;
  }
  get me() {
    return this.v.crew.find((p) => p.id === this.s.self.id);
  }
  get busy() {
    return this.controls.menu || !!this.me;
  }
  frame(dt: number, gl: T.WebGLRenderer) {
    const { s, v, input: i, controls: c, flight: f } = this;
    this.time += dt;
    const a = this.me ?? pilot(),
      state = v.state;
    const away = a.zone !== "ground",
      seat = a.zone === "seat";
    const can = i.locked && !s.menu.isOpen && !s.rovers.driving && !i.modal?.();
    if (this.previous !== a.zone) {
      if (seat || this.previous === "seat") {
        c.menu = false;
        c.panel.page = 0;
        c.velocity.setScalar(0);
        c.build = 0;
        i.nudging = false;
      }
      if (a.zone === "station" && this.previous === "seat") {
        c.yaw = 0;
        c.pitch = 0;
        s.audio.pickup();
        this.aura.announce("arrival");
        this.notice = `AURA · ${lines.arrival}`;
        this.until = this.time + 8;
      }
      this.previous = a.zone;
    }
    if (can && (i.pressed("orbit") || (away && i.pressed("map")))) {
      if (!techDone(s.tech, "orbit")) s.toast(t("orbitUi.needPhase8"), "#8dfaff");
      else if (!seat || !state.time) {
        c.menu = !c.menu;
        if (i.pressed("map")) {
          c.panel.page = 4;
          c.menu = true;
        }
        s.audio.tone(587, 0.12, 0.04);
      }
    }
    const current = state.time
      ? { ...state, time: Math.max(0.001, state.time - (performance.now() - this.progress) / 1000) }
      : state;
    f.update(current, this.time);
    for (const m of v.crew) {
      const r = this.remotes.get(m.id);
      if (r) {
        r.buffer.length = 0;
        r.avatar.root.visible = false;
      }
    }
    let text = "",
      flash = 0,
      surface = false;
    if (away) {
      this.space ??= new Space(c.panel.belt);
      const space = this.space;
      f.approach(space, current);
      space.sky.material.uniforms.alt!.value = 1;
      if (seat) {
        if (!c.menu && i.pressed("crouch")) f.exterior = !f.exterior;
        const ride = f.ride(space, current, a, s.audio, dt);
        surface = ride.surface;
        text = ride.text;
        flash = ride.flash;
        s.viewModel.root.visible = false;
      } else {
        text = c.walk(space, a, v, dt);
        this.audioIn -= dt;
        if (this.audioIn <= 0) {
          this.audioIn = 2.5;
          s.audio.tone(a.zone === "station" ? 92.5 : 61, 2.8, 0.029, "sine", undefined, 0, 0.35);
          if (a.zone === "eva") s.audio.burst({ type: "lowpass", freq: 530, dur: 0.94, gain: 0.025, attack: 0.3 });
        }
      }
      for (const [id, av] of this.avatars)
        if (!v.crew.some((m) => m.id === id)) {
          av.dispose();
          av.root.removeFromParent();
          this.avatars.delete(id);
        }
      for (const m of v.crew) {
        if (m.id === s.self.id) continue;
        let av = this.avatars.get(m.id);
        if (!av) {
          av = new RemoteAvatar(m.name, m.hue);
          this.avatars.set(m.id, av);
        }
        if (m.zone === "seat") {
          const ship = surface ? f.dock : space.shuttle;
          ship.root.add(av.root);
          av.root.position.set(m.seat % 2 ? 0.85 : -0.85, 1.14, m.seat < 2 ? -2 : 0.45);
        } else {
          space.scene.add(av.root);
          av.root.position.lerp(new T.Vector3(m.x, m.y, m.z), 0.34);
        }
      }
      space.update(state, a, this.time, c.light);
      f.render(gl, space, surface);
    }
    const panel = c.menu && i.locked ? c.terminal(v, a) : "";
    if (!i.locked) c.menu = false;
    const header = seat
      ? "ESTRATO　/　AURORA"
      : t("orbitUi.headStatus", {
          zone: t(a.zone === "station" ? "orbitUi.chartStation" : "orbitUi.headEva"),
          o2: Math.ceil(a.oxygen),
          energy: Math.ceil(a.energy),
          kw: state.kw,
          heat: Math.round(state.heat),
        });
    const hud = away && i.locked ? `<header>${header}</header><footer>${text}</footer>` : "";
    const html = panel + hud + (this.time < this.until ? `<aside>${this.notice}</aside>` : "");
    if (html !== this.last) {
      this.ui.innerHTML = html;
      this.last = html;
    }
    this.ui.style.background = flash ? `rgba(200,240,255,${flash})` : "";
    document.body.classList.toggle("in-orbit", away && i.locked);
    return away;
  }
}
