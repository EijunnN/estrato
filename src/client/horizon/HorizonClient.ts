import * as T from "three";
import { techDone } from "../../shared/data/tech";
import { type HState, initial } from "../../shared/horizon/model";
import { stormAt } from "../../shared/horizon/sim";
import { t as tr } from "../../shared/i18n/t";
import type { Member } from "../../shared/orbit/model";
import type { Aura } from "../aura/Aura";
import type { Input } from "../core/Input";
import { OrbitClient } from "../orbit/OrbitClient";
import type { RemotePlayers } from "../remote/RemotePlayers";
import type { Session, Welcome } from "../session/Session";
import { Console } from "./console/Console";
import { DawnShow } from "./DawnShow";
import { Deep } from "./Deep";
import { DeepScene } from "./scene/DeepScene";
import { Outside } from "./scene/Outside";

/**
 * Proyecto Horizonte de Sucesos on the client. It is the orbital client (G7) plus the project: the science console
 * (J), the ship and the deep region for whoever is out there, and what the project puts in everybody's sky. The
 * state comes from the server at 2 Hz; its clock runs on between.
 */
export class HorizonClient extends OrbitClient {
  private h: HState;
  private got = performance.now();
  private readonly seed: number;
  private readonly panel = new Console((o) => this.s.net.send({ t: "horizon", ...o }));
  private readonly el = document.createElement("div");
  private readonly deep: Deep;
  private readonly outside: Outside;
  private readonly dawn: DawnShow;
  private readonly eye: T.Vector3;
  private far: Member[] = [];
  private shown = "";
  private drawIn = 0;
  private note = "";
  private noteUntil = 0;
  private storm = 0;
  constructor(
    s: Session,
    input: Input,
    w: Welcome,
    stage: T.Scene,
    private readonly others: RemotePlayers,
    aura: Aura,
    quality: { level: string },
    sky: { giantDir: T.Vector3 },
  ) {
    super(s, input, w, stage, others, aura);
    const low = quality.level === "low";
    this.eye = stage.children.find((c) => c instanceof T.PerspectiveCamera)?.position ?? new T.Vector3();
    this.h = w.horizon ?? initial();
    this.seed = w.seed;
    this.el.id = "horizon";
    document.body.append(this.el);
    this.deep = new Deep((o) => s.net.send({ t: "horizon", ...o }), input, low);
    this.outside = new Outside(stage, sky.giantDir, low);
    this.dawn = new DawnShow(s, aura, () => (this.deep.scene ??= new DeepScene(low)));
    s.net.on("singularity", (m) => {
      const [was, now] = [this.h, m.state];
      const say = (line: Parameters<Aura["announce"]>[0]) => aura.announce(line, tr("deepUi.source"));
      if (now.route && !was.route) {
        say("echo");
        for (const [j, hz] of [220, 277, 330, 440, 554].entries())
          s.audio.tone(hz, 2.4, 0.04, "sine", undefined, j * 0.28, 0.2);
      }
      if (now.umbra && !was.umbra) say("umbra");
      if (now.grid.sectors.some((q, i) => q.fault === "thermal" && was.grid.sectors[i]?.fault !== "thermal"))
        say("thermal");
      this.dawn.heard(was, now);
      this.h = now;
      this.got = performance.now();
    });
    s.net.on("voyagers", (m) => {
      const me = (list: Member[]) => list.find((p) => p.id === s.self.id)?.zone;
      if (me(m.crew) === "deep" && me(this.far) === "umbra") aura.announce("deep", tr("deepUi.source"));
      this.far = m.crew;
    });
    s.net.on("built", (m) => {
      if (m.ok || !this.far.some((p) => p.id === s.self.id)) return;
      this.note = m.reason?.replaceAll("<", "&lt;") ?? tr("orbitUi.linkCheck");
      this.noteUntil = this.time + 3.5;
    });
  }
  /** The project clock now (s): the last one heard plus the time since. */
  get clock() {
    return this.h.clock + (performance.now() - this.got) / 1000;
  }
  private get mine() {
    return this.far.find((p) => p.id === this.s.self.id);
  }
  override get busy() {
    return this.panel.open || !!this.mine || this.dawn.cinema || super.busy;
  }
  override frame(dt: number, gl: T.WebGLRenderer) {
    const { s, input: i, panel, h } = this;
    const mine = this.mine;
    const can = i.locked && !s.menu.isOpen && !s.rovers.driving && !i.modal?.();
    if (can && i.pressed("horizon")) {
      if (!techDone(s.tech, "horizon")) s.toast(tr("deepUi.needPhase9"), "#ffb05a");
      else {
        panel.open = !panel.open;
        this.controls.menu = false;
        this.drawIn = 0;
        s.audio.tone(panel.open ? 494 : 370, 0.14, 0.04);
      }
    }
    if (!i.locked) panel.open = false;
    for (const m of this.far) {
      const r = this.others.get(m.id);
      if (!r) continue;
      r.buffer.length = 0;
      r.avatar.root.visible = false;
    }
    const since = (performance.now() - this.got) / 1000;
    const zone = mine?.zone ?? this.me?.zone ?? "ground";
    const show = this.dawn.frame(h, this.clock, zone, can && !panel.open, i);
    let html = "";
    this.drawIn -= dt;
    if (panel.open) {
      const base = { h, seed: this.seed, t: this.clock, stock: this.v.state.stock, zone, free: s.tech.sandbox };
      const rx = [...s.machines.placed.values()].filter((p) => p.state.type === "beam_receiver");
      const receivers = rx.map((p) => ({ id: p.state.id, kw: p.state.flow ?? 0 }));
      const more = {
        pending: s.campaign.industryPending,
        can: zone === "station" || s.tech.sandbox,
        dawn: this.dawn,
        crew: this.far,
        receivers,
      };
      html = panel.frame({ ...base, ...more }, i, dt);
      i.swallow();
    }
    const k = DeepScene.progress(h, since);
    this.outside.update(h, this.clock, dt, k, this.eye, this.space, show);
    let away = true;
    if (mine) {
      const second = Math.floor(this.clock);
      if (mine.zone === "deep" && second !== this.storm) {
        this.storm = second; // once a second: a perturbation half a minute away gets one warning
        if (stormAt(this.seed, second).wait === 30) this.aura.announce("storm", tr("deepUi.source"));
      }
      const f = { h, seed: this.seed, t: this.clock, since, me: mine, crew: this.far };
      const hud = this.deep.frame(f, dt, gl, show, s.tech.sandbox);
      const aside = this.time < this.noteUntil ? `<aside>${this.note}</aside>` : "";
      const next =
        i.locked && !panel.open ? `<header>${hud.header}</header><footer>${hud.footer}</footer>${aside}` : "";
      if (next !== this.last) this.ui.innerHTML = this.last = next;
      this.time += dt;
      s.viewModel.root.visible = false;
      document.body.classList.toggle("in-orbit", i.locked);
    } else if (this.dawn.cinema) this.dawn.film(h, this.seed, this.far, this.clock, dt, k, gl);
    else away = super.frame(dt, gl);
    if (html !== this.shown && (this.drawIn <= 0 || !html)) {
      this.el.innerHTML = this.shown = html;
      this.drawIn = 0.1;
    }
    return away;
  }
}
