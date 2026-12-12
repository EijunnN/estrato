import * as THREE from "three";
import { type CampaignState, COLONY_BADGE } from "../../shared/campaign/phases";
import { MACHINES } from "../../shared/data/machines";
import type { Audio } from "../audio/Audio";
import type { Session } from "../session/Session";
import type { HUD } from "../ui/hud/HUD";
import type { WorldScene } from "../world/WorldScene";
import { CampaignHud } from "./CampaignHud";
import { CommsBand } from "./CommsBand";
import { campaignNow } from "./campaignText";
import { OrbitalLaunch } from "./OrbitalLaunch";

/**
 * The co-op campaign on this client: keeps the room's campaign current (Session.campaign), shows it on the HUD card,
 * plays Orbital Control's transmissions, runs the launch sequence when a phase goes up from a nexus, and tells the
 * server when the player runs a scanner pulse (the reconnaissance objective).
 */
export class CampaignClient {
  private readonly hud = new CampaignHud();
  private readonly comms: CommsBand;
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
  ) {
    this.comms = new CommsBand(audio);
    this.launch = new OrbitalLaunch(stage, scene.sky.giantDir, audio);
    campaignNow.state = s.campaign;
    const net = s.net;
    net.on("campaign", ({ campaign }) => this.set(campaign));
    net.on("comms", ({ text }) => this.comms.say(text));
    net.on("phaseLaunched", ({ phase, nexusId, by }) => {
      const p = s.machines.placed.get(nexusId);
      if (p) {
        const h = MACHINES.nexus.height;
        const top = new THREE.Vector3(p.state.x, p.view.group.position.y + h, p.state.z);
        this.launch.start(top, h, p.view);
      }
      const what = phase >= 4 ? COLONY_BADGE : `Fase ${phase} lanzada a órbita`;
      hud.toast(`${what} · ${by}`, "#ffb547");
    });
  }

  update(dt: number) {
    const s = this.s;
    this.comms.muted = s.tech.sandbox;
    this.hintIn -= dt;
    if (this.hintIn <= 0) {
      this.hintIn = 0.2;
      this.hud.set(s);
    }
    this.comms.update(dt);
    this.launch.update(dt);
    // A scanner pulse restarts its age: tell the server once (it only counts for the first phase).
    const age = s.scanner.age;
    if (age < this.scanAge && !this.scanned && s.campaign.phase === 1) {
      this.scanned = true;
      s.net.send({ t: "scanned" });
    }
    this.scanAge = age;
  }

  private set(c: CampaignState) {
    this.s.campaign = c;
    campaignNow.state = c;
  }
}
