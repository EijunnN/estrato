import { type Camera, Vector3 } from "three";
import { t } from "../../shared/i18n/t";
import type { Settings } from "../app/settings";
import { PowerCoach } from "../control/engineering/PowerCoach";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import type { WorldScene } from "../world/WorldScene";
import { discovery, guidance, phaseHint, warning } from "./context";
import { cycle } from "./controls";
import { type Hint, tutorial } from "./guide";
import type { Line } from "./lines";
import { AuraView } from "./view";
import { Voice } from "./voice";
export class Aura {
  private view = new AuraView();
  private voice: Voice;
  private origin: Vector3;
  private dir = new Vector3();
  private yaw: number;
  private key: string;
  private flags = new Set<string>();
  private crew: boolean;
  private age: number;
  private time = 0;
  private sample = 0;
  private since = 0;
  private current?: Hint;
  private last?: Hint;
  private warning = "";
  private warningAt = 0;
  private spoken = new Map<Line, number>();
  private mode = "";
  private zone = "";
  private zoneAt = 0;
  private phase = "";
  private phaseAt = 0;
  private boot = -1;
  private coach = new PowerCoach();
  constructor(
    private s: Session,
    private scene: WorldScene,
    private camera: Camera,
    private settings: Settings,
  ) {
    this.age = s.scanner.age;
    this.voice = new Voice(s.audio);
    this.origin = s.player.pos.clone();
    this.yaw = s.player.yaw;
    this.key = ["estrato.aura.1", scene.world.seed, s.room, s.self.name].join(":");
    try {
      this.flags = new Set(JSON.parse(localStorage.getItem(this.key) ?? "[]"));
    } catch {}
    this.crew = s.machines.placed.size >= 2 || s.campaign.phase > 1;
  }
  announce(line: Line, action = t("auraDo.orbital")) {
    if (this.settings.auraMode === "off") return;
    this.voice.volume(this.settings.auraVolume);
    this.display({ line, action }, false);
  }
  private mark(id: string) {
    if (this.flags.has(id)) return;
    this.flags.add(id);
    try {
      localStorage.setItem(this.key, JSON.stringify([...this.flags]));
    } catch {}
  }
  private clear() {
    if (this.current || this.voice.busy) this.voice.stop();
    this.view.show(undefined, false, false);
    this.current = undefined;
    this.s.menu.guide = "";
    this.sample = 0;
  }
  update(dt: number, input: Input) {
    const s = this.s;
    if (!input.locked || input.modal?.() || s.rovers.driving) return this.clear();
    const repeat = input.pressed("aura");
    if (input.pressed("auraMode")) {
      s.toast(`AURA · ${cycle(this.settings)}`, "#81ffed");
      this.clear();
      return;
    }
    const mode = this.settings.auraMode;
    if (mode !== this.mode) {
      this.clear();
      this.mode = mode;
      this.phase = "";
    }
    if (mode === "off") return;
    this.time += dt;
    this.voice.volume(this.settings.auraVolume);
    if (s.scanner.age < this.age) this.mark("scan");
    this.age = s.scanner.age;
    if (s.menu.isOpen && s.menu.sel.machine !== null && s.menu.sel.page === "machine") this.mark("visit");
    if (
      !this.flags.has("move") &&
      this.origin.distanceTo(s.player.pos) > 3 &&
      Math.abs(this.yaw - s.player.yaw) + Math.abs(s.player.pitch) > 0.06
    )
      this.mark("move");
    this.sample -= dt;
    if (this.sample <= 0 || repeat) {
      this.sample = 0.23;
      const hint = this.evaluate(mode === "guided");
      this.display(repeat ? (hint ?? this.last) : hint, repeat);
    }
    const hint = this.current;
    s.menu.guide = hint && s.menu.isOpen ? guidance(hint, s) : "";
    this.view.show(hint, s.menu.isOpen, this.voice.busy);
    this.view.project(this.camera);
  }
  private display(h: Hint | undefined, repeat: boolean) {
    if (!h) {
      if (this.voice.busy) return;
      this.current = undefined;
      return;
    }
    const change = h.line !== this.current?.line || h.silent !== this.current?.silent;
    if (change || repeat) {
      this.since = this.time;
      this.voice.stop();
      if (!h.silent && (repeat || this.time - (this.spoken.get(h.line) ?? -100) > 45)) {
        this.spoken.set(h.line, this.time);
        void this.voice.play(h.line);
      }
    }
    if (change || h.target || this.current?.target) {
      const taken = h.target === "ore" ? new Set([...this.s.machines.footprints()].map((m) => m.node)) : undefined;
      this.view.locate(this.scene, this.s.player.pos, h.target, taken);
    }
    this.last = this.current = h;
  }
  private evaluate(guided: boolean): Hint | undefined {
    const s = this.s;
    const hit = s.machines.aim(this.camera.position, this.camera.getWorldDirection(this.dir), 5.2);
    const problem = warning(s, this.scene, hit);
    const key = problem?.action ?? "";
    if (this.warning !== key) {
      this.warning = key;
      this.warningAt = this.time;
    }
    const elapsed = this.time - this.warningAt;
    if (problem && (problem.line === "danger" || (elapsed > 2 && elapsed < 10))) return problem;
    const energy = this.coach.check(this.time, s.tech, s.map.monitor.alerts, guided);
    if (energy) return energy;
    if (!guided) return;
    if (!this.flags.has("intro")) {
      if (this.boot < 0) this.boot = this.time;
      const age = this.time - this.boot;
      if (age < 3.8 || (this.current?.line === "online" && this.voice.busy))
        return { line: "online", action: t("auraDo.boot") };
      if (age < 11 || this.voice.busy) return { line: this.crew ? "crew" : "intro", action: t("auraDo.walk") };
      this.mark("intro");
    }
    const found = discovery(s, this.scene);
    if (this.zone !== (found?.line ?? "")) {
      this.zone = found?.line ?? "";
      this.zoneAt = this.time;
    }
    if (found && this.time - this.zoneAt < 12) return found;
    const ms = [...s.machines.footprints()];
    const pos = s.player.pos;
    const keyPhase = s.campaign.completed ? "complete" : `phase${s.campaign.phase}`;
    if (this.phase !== keyPhase) {
      this.phase = keyPhase;
      this.phaseAt = this.time;
    }
    const done = this.flags.has("success") || s.campaign.phase >= 5;
    const established = s.campaign.phase > 1 || s.campaign.done.includes("first_belt");
    if (!done && (!established || (this.crew && !this.flags.has("visit") && ms.length))) {
      ms.sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z));
      const hint = tutorial({
        inv: s.inventory,
        tech: s.tech,
        machines: ms,
        cables: [...s.machines.cableStates()],
        belts: [...s.belts.states()],
        queue: s.queue.jobs,
        moved: this.flags.has("move"),
        scanned: this.flags.has("scan"),
        visited: this.flags.has("visit"),
        crew: this.crew,
        wiring: s.wire.midSpan,
        laying: s.laying.midSpan,
        placing: s.wire.active ? "cable" : s.laying.active ? "belt" : s.build.item,
      });
      if (hint.line === "success") this.mark("success");
      if (this.current?.line === "stuck" && this.current.action === hint.action && this.time - this.since < 7)
        return this.current;
      if (this.current?.line === hint.line && this.time - this.since > 55) return { ...hint, line: "stuck" };
      return hint;
    }
    if (this.current?.line === "success" && this.time - this.since < 8) return this.current;
    if (!s.tech.sandbox && (this.time - this.phaseAt < 12 || this.time - this.phaseAt > 95)) {
      if (this.time - this.phaseAt > 95) this.phaseAt = this.time;
      return phaseHint(s, ms);
    }
  }
}
