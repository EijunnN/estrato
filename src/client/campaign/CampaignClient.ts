import * as THREE from "three";
import type { CampaignState } from "../../shared/campaign/phases";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import { transitStage } from "../gravity/transitYard";
import { Beacon } from "../industry/Beacon";
import type { Session } from "../session/Session";
import type { HUD } from "../ui/hud/HUD";
import type { WorldScene } from "../world/WorldScene";
import { CampaignHud } from "./CampaignHud";
import { CommsBand } from "./CommsBand";
import { campaignNow } from "./campaignText";
import { ColonySummary } from "./finale/ColonySummary";
import { FinaleSequence } from "./finale/FinaleSequence";
import { OrbitalStation, stationStage } from "./finale/OrbitalStation";
import { OrbitalLaunch } from "./OrbitalLaunch";
import { FirstSignal } from "./signal/FirstSignal";

/**
 * The co-op campaign on this client: keeps the room's campaign current (Session.campaign), shows it on the HUD card,
 * plays Orbital Control's transmissions, runs the launch sequence when a phase goes up from a nexus, and tells the
 * server when the player runs a scanner pulse (the reconnaissance objective).
 */
export class CampaignClient {
  private readonly signal: FirstSignal;
  private readonly beacon = new Beacon();
  private readonly hud = new CampaignHud();
  private readonly comms: CommsBand;
  readonly summary: ColonySummary;
  readonly station: OrbitalStation;
  private readonly finale: FinaleSequence;
  private readonly launch: OrbitalLaunch;
  /** The scanner's age last frame (a pulse makes it drop); none yet, so the first frame never counts as a pulse. */
  private hintIn = 0;
  private scanAge = Number.NEGATIVE_INFINITY;
  private scanned = false;

  constructor(
    private readonly s: Session,
    scene: WorldScene,
    stage: THREE.Object3D,
    audio: Audio,
    hud: HUD,
    input: Input,
    players: () => number,
  ) {
    this.comms = new CommsBand(audio);
    this.station = new OrbitalStation(stage, scene.sky.giantDir);
    this.signal = new FirstSignal(s, input, scene.world.seed, this.station, (text) => this.comms.say(text));
    this.summary = new ColonySummary(() => {
      input.requestLock();
    });
    this.finale = new FinaleSequence(stage, this.station, s, audio, this.summary, players);
    this.launch = new OrbitalLaunch(stage, this.station, audio);
    s.menu.onReplay = (id) => {
      if (s.campaign.completed) this.finale.start(id, s.self.name, true);
    };
    campaignNow.state = s.campaign;
    const net = s.net;
    net.on("campaign", ({ campaign }) => this.set(campaign));
    net.on("comms", ({ text }) => this.comms.say(text));
    net.on("phaseLaunched", ({ phase, nexusId, by }) => {
      if (phase === 4) return this.finale.start(nexusId, by);
      const p = s.machines.placed.get(nexusId);
      if (p) {
        const h = MACHINES.nexus.height;
        const top = new THREE.Vector3(p.state.x, p.view.group.position.y + h, p.state.z);
        this.launch.start(top, h, p.view);
      }
      const what = t("hud.phaseLaunched", { n: phase });
      hud.toast(`${what} · ${by}`, "#ffb547");
    });
  }

  update(dt: number) {
    const s = this.s;
    this.signal.update(dt);
    this.beacon.update(s, dt);
    this.comms.muted = s.tech.sandbox;
    this.hintIn -= dt;
    if (this.hintIn <= 0) {
      this.hintIn = 0.2;
      this.hud.set(s, this.signal.jobs);
    }
    if (!this.finale.approaching) this.comms.update(dt);
    const level = s.tech.sandbox ? 4 : stationStage(s.campaign);
    const hold = this.finale.approaching || this.launch.approaching;
    const yard = s.tech.sandbox ? 2 : transitStage(s.campaign) - (hold && s.campaign.phase === 7 ? 1 : 0);
    this.station.update(dt, s.rig.eyePosition, hold && s.campaign.phase < 5 ? Math.max(0, level - 1) : level, yard);
    this.launch.update(dt);
    this.finale.update();
    // A scanner pulse restarts its age: tell the server once (it only counts for the first phase).
    const age = s.scanner.age;
    if (age < this.scanAge && !this.scanned && s.campaign.phase === 1) {
      this.scanned = true;
      s.net.send({ t: "scanned" });
    }
    this.scanAge = age;
  }

  private set(c: CampaignState) {
    this.signal.changed(c);
    this.s.campaign = c;
    campaignNow.state = c;
  }
}
