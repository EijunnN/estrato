import * as T from "three";
import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { Audio } from "../../audio/Audio";
import type { MachineView } from "../../machines/MachineView";
import type { Session } from "../../session/Session";
import type { ColonySummary } from "./ColonySummary";
import { finaleAudio } from "./finaleAudio";
import { LaunchEffects } from "./launchEffects";
import { disposeTree } from "./model";
import type { OrbitalStation } from "./OrbitalStation";
import { Ark } from "./rocketMesh";

export function finaleFrame(time: number) {
  const cue =
    time < 6
      ? `T-0${Math.min(5, 6 - Math.floor(time))}`
      : time < 7.6
        ? t("hud.cueLift")
        : time >= 14 && time < 15.8
          ? t("hud.cueSeparation")
          : time >= 21 && time < 22
            ? t("hud.cueOrbit")
            : "";
  return { cue, lift: time >= 6, separated: time >= 14, docked: time >= 21, summary: time >= 22, done: time >= 26 };
}

interface Run {
  start: number;
  previous: number;
  by: string;
  replay: boolean;
  ark: Ark;
  effects: LaunchEffects;
  top: T.Vector3;
  view: MachineView;
}

/** Time from receipt of phaseLaunched, independent of frame clamping or a hidden tab. */
export class FinaleSequence {
  private run?: Run;
  constructor(
    private readonly stage: T.Object3D,
    private readonly station: OrbitalStation,
    private readonly s: Session,
    private readonly audio: Audio,
    private readonly panel: ColonySummary,
    private readonly players: () => number,
  ) {}
  get approaching() {
    return !!this.run && !this.run.replay && this.run.previous < 21;
  }
  start(id: number, by: string, replay = false, now = performance.now()) {
    const nexus = this.s.machines.placed.get(id);
    if (nexus?.state.type !== "nexus" || this.panel.dialog.open) return;
    if (this.run) {
      if (this.run.previous < 22) return;
      disposeTree(this.run.ark.root);
    }
    const { view, state } = nexus;
    const base = new T.Vector3(state.x, view.group.position.y, state.z);
    const top = base.clone();
    top.y += MACHINES.nexus.height;
    const ark = new Ark();
    this.stage.add(ark.root);
    this.run = { ark, top, view, by, replay, effects: new LaunchEffects(ark, base), previous: -1, start: now };
    if (this.s.menu.isOpen) this.s.menu.close();
    this.update(now);
  }
  update(now = performance.now()) {
    const r = this.run;
    if (!r) return;
    const t = Math.max(0, (now - r.start) / 1000);
    const frame = finaleFrame(t),
      before = finaleFrame(r.previous);
    const eye = this.s.rig.eyePosition;
    const prev = r.previous;
    r.previous = t;
    this.panel.cue(frame.cue);
    finaleAudio(this.audio, r.top, prev, t);
    if (frame.lift && !before.lift && t < 7) this.s.rig.addShake(1.2 / (1 + eye.distanceTo(r.top) / 32));
    if (frame.docked && !before.docked && t < 23) this.station.pulseDock(true);
    if (frame.summary && !before.summary) this.panel.show(this.s, r.by, this.players(), r.replay);
    if (frame.done) {
      r.view.ringBoost = 0;
      disposeTree(r.ark.root);
      this.run = undefined;
      return;
    }
    r.view.ringBoost = 26 * T.MathUtils.smoothstep(t, 0, 6) * (1 - T.MathUtils.smoothstep(t, 6, 9));
    r.ark.pose(t, r.top, this.station.root.position);
    r.effects.update(t, Math.max(0, prev), eye);
  }
}
