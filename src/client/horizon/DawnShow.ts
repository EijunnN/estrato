import * as T from "three";
import { RING } from "../../shared/horizon/corona";
import { BEATS, beatAt, DAWN, ROLES, requirements } from "../../shared/horizon/dawn";
import type { HState } from "../../shared/horizon/model";
import { t as tr } from "../../shared/i18n/t";
import type { Member } from "../../shared/orbit/model";
import type { Aura } from "../aura/Aura";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import type { DeepScene } from "./scene/DeepScene";

/** One chord per beat (Hz): the colony's Chillsynth pads opening from a drone to a major lift. Six voices at most. */
const CHORDS = [[55], [110, 164.8, 196, 246.9], [87.3, 174.6, 220, 261.6, 329.6], [130.8, 196, 261.6, 329.6, 392]];
CHORDS.push([98, 196, 246.9, 293.7, 392], [146.8, 220, 293.7, 370, 440, 587.3]);
/** The optional film: [second, camera, what it looks at]. */
const SHOTS: [number, number[], number[]][] = [
  [0, [70, 24, 96], [0, RING.Y, RING.Z]],
  [9, [46, -70, -110], [0, RING.Y - RING.R, RING.Z]],
  [20, [-130, 70, -30], [0, RING.Y, RING.Z]],
  [32, [100, 80, -310], [0, 30, 260]],
  [40, [0, 150, 130], [0, RING.Y, RING.Z]],
  [DAWN.S, [0, 170, 240], [0, RING.Y, RING.Z]],
];
const CALM = "estrato.dawn.calm";
const row = (name: string, value: string) => `<div><span>${name}</span><b>${value}</b></div>`;

/**
 * Primer amanecer as each client lives it: the same seconds for everybody (they come from the project clock), AURA's
 * lines and the music beat by beat, an optional film and gentler light, and afterwards the room's real figures. A
 * replay runs on this client's own clock and tells the server nothing.
 */
export class DawnShow {
  cinema = false;
  calm = localStorage.getItem(CALM) === "1";
  private readonly el = document.createElement("div");
  private replayAt = -1;
  private beat = -1;
  private told = false;
  private summary = false;
  private shown = "";
  private ready = false;
  constructor(
    private readonly s: Session,
    private readonly aura: Aura,
    private readonly scene: () => DeepScene,
  ) {
    this.el.id = "dawn";
    document.body.append(this.el);
  }
  private say(line: Parameters<Aura["announce"]>[0]) {
    this.aura.announce(line, tr("deepUi.source"));
  }
  /** The server's state changed: keys turned, the crown ready, the first deliveries. */
  heard(was: HState, now: HState) {
    ROLES.forEach((r, i) => {
      if (now.dawn.armed[i] && !was.dawn.armed[i] && !now.dawn.at) this.say(r.line);
    });
    const ready = !now.dawn.done && requirements(now).every((q) => q.ok);
    if (!now.dawn.at && was.dawn.armed.some(Boolean) && !now.dawn.armed.some(Boolean)) {
      const missing = requirements(now).find((q) => !q.ok);
      const reason = missing ? missing.name : tr("deepUi.dawnTimeout");
      this.s.toast(tr("deepUi.dawnCancel", { reason }), "#ffb05a");
    }
    if (ready && !this.ready) this.say("dawn_ready");
    this.ready = ready;
    if (now.supplied > 0 && !was.supplied) this.say("supplied");
    if (now.grid.flow.ground > 0 && !was.ledger.deliveredMJ && !now.dawn.done) this.say("corona");
    if (now.dawn.done && !was.dawn.done) this.summary = true;
  }
  /** Start the sequence again, here only. */
  replay() {
    this.replayAt = performance.now();
    this.beat = -1;
    this.summary = false;
  }
  /** Seconds into the sequence (-1: not running); plays what this frame owes. */
  frame(h: HState, clock: number, zone: string, can: boolean, i: Input) {
    const live = h.dawn.at > 0 && !h.dawn.done ? clock - h.dawn.at : -1;
    let t = live >= 0 ? live : this.replayAt >= 0 ? (performance.now() - this.replayAt) / 1000 : -1;
    if (t >= DAWN.S) {
      if (live < 0) this.summary = true;
      this.replayAt = -1;
      t = -1;
    }
    if (t < 0) {
      this.cinema = false;
      this.beat = -1;
      this.told = false;
    } else {
      if (can && i.pressed("inspect")) this.cinema = !this.cinema;
      if (can && i.pressed("mark")) {
        this.calm = !this.calm;
        localStorage.setItem(CALM, this.calm ? "1" : "0");
      }
      const b = beatAt(t);
      if (b !== this.beat) {
        const late = this.beat < 0 && t - BEATS[b]!.t > 3; // joined mid-sequence: no stale line, but the music comes in
        this.beat = b;
        const line = BEATS[b]!.line;
        if (line && !late) this.say(line);
        const space = zone !== "ground";
        const long = (BEATS[b + 1]?.t ?? DAWN.S + 4) - BEATS[b]!.t + 3;
        CHORDS[b]!.forEach((hz, n) => {
          this.s.audio.tone(
            hz,
            long,
            space ? 0.02 : 0.03,
            n % 2 || space ? "sine" : "triangle",
            undefined,
            n * 0.35,
            1.6,
          );
        });
        if (!space && (b === 2 || b === 5))
          this.s.audio.burst({ type: "lowpass", freq: 300, sweepTo: 1400, dur: 3.2, gain: 0.05, attack: 1.4 });
      }
      if (t > 30 && !this.told && this.beat === 3) {
        this.told = true;
        this.say("dawn_journey");
      }
    }
    if (this.summary && can && i.pressed("interact")) this.summary = false;
    const flash = t < 0 ? 0 : Math.max(Math.exp(-Math.abs(t - 20.5) * 1.6), Math.exp(-Math.abs(t - 47.5) * 1.2));
    const glow = flash * (this.calm ? 0.05 : 0.3);
    let html = "";
    if (t >= 0)
      html = `${this.cinema ? "<u></u><u></u>" : ""}<p><b>${tr("deepUi.dawnFirst")}</b>${BEATS[Math.max(0, this.beat)]!.name}<i style="width:${((t / DAWN.S) * 100).toFixed(1)}%"></i><small>${tr("deepUi.dawnKeys", { view: tr(this.cinema ? "deepUi.viewFree" : "deepUi.viewCinema"), flash: tr(this.calm ? "deepUi.flashNormal" : "deepUi.flashReduced") })}${live < 0 ? `　　${tr("deepUi.dawnLocal")}` : ""}</small></p>`;
    else if (this.summary && h.dawn.summary) {
      const m = h.dawn.summary;
      const hours = `${Math.floor(m.clock / 3600)} h ${Math.floor((m.clock % 3600) / 60)} min`;
      const rows = [
        row(tr("deepUi.sumDuration"), hours),
        row(tr("deepUi.sumEnergy"), `${(m.deliveredMJ / 1000).toFixed(1)} GJ`),
        row(tr("deepUi.sumPeak"), `${(m.peakKW / 1000).toFixed(1)} MW`),
        row(tr("deepUi.sumArcs"), String(m.arcs)),
        row(tr("deepUi.sumRx"), String(m.receivers)),
        row(tr("deepUi.sumBlocks"), String(m.blocks)),
        row(tr("deepUi.sumTrips"), String(m.trips)),
        row(tr("deepUi.sumFreight"), tr("deepUi.sumUnits", { n: m.freight })),
        row(tr("deepUi.sumData"), String(m.data)),
        row(tr("deepUi.sumLost"), String(m.probesLost)),
        row(tr("deepUi.sumRescues"), String(m.rescues)),
      ].join("");
      const who = m.crew.join(", ") || tr("deepUi.sumNobody");
      html = `<section><small>${tr("deepUi.sumTitle")}</small><h2>${tr("deepUi.sumHead")}</h2><div class="rows">${rows}</div><p>${tr("deepUi.sumCrew", { who })}</p><p class="dim">${tr("deepUi.sumNote")}</p><footer>${tr("deepUi.sumFoot")}</footer></section>`;
    }
    if (html !== this.shown) this.el.innerHTML = this.shown = html;
    this.el.style.background = glow > 0.004 ? `rgba(255,205,150,${glow.toFixed(3)})` : "";
    return t;
  }
  /** The film: the deep region from a camera of its own, for whoever chose it, wherever they are. */
  film(h: HState, seed: number, crew: Member[], clock: number, dt: number, k: number, gl: T.WebGLRenderer) {
    const sc = this.scene();
    const t = h.dawn.at > 0 && !h.dawn.done ? clock - h.dawn.at : (performance.now() - this.replayAt) / 1000;
    const n = Math.max(
      0,
      SHOTS.findLastIndex((q) => t >= q[0]),
    );
    const [a, b] = [SHOTS[n]!, SHOTS[Math.min(SHOTS.length - 1, n + 1)]!];
    const u = T.MathUtils.smoothstep((t - a[0]) / Math.max(1, b[0] - a[0]), 0, 1);
    const mix = (p: number[], q: number[]) => new T.Vector3(...p).lerp(new T.Vector3(...q), u);
    const shake = this.calm ? 0 : 0.25 * Math.exp(-Math.abs(t - 21) * 0.8);
    sc.camera.position
      .copy(mix(a[1], b[1]))
      .add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(shake));
    sc.camera.lookAt(mix(a[2], b[2]));
    sc.show = t;
    sc.update(h, seed, crew, -1, clock, dt, k, false);
    sc.render(gl);
  }
}
