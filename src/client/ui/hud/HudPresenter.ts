import { colors } from "../../../shared/control/pins";
import { ITEMS } from "../../../shared/data/items";
import { RESOURCE_NODES } from "../../../shared/data/resources";
import { t } from "../../../shared/i18n/t";
import type { Audio } from "../../audio/Audio";
import { HazardAlarm } from "../../audio/hazardAlarm";
import { Widgets } from "../../control/Widgets";
import type { RemotePlayers } from "../../remote/RemotePlayers";
import type { Renderer } from "../../render/Renderer";
import { COLORS } from "../../scanner/Scanner";
import type { Session } from "../../session/Session";
import type { ChunkManager } from "../../world/streaming/ChunkManager";
import { CompassHud } from "../compass/CompassHud";
import { compassMarks } from "../compass/compassMarks";
import { Hotbar } from "../hotbar/Hotbar";
import type { HUD } from "./HUD";
import { SuitHud } from "./SuitHud";
import { TechHud } from "./TechHud";
import { VitalsHud } from "./VitalsHud";

/** Pushes per-frame game state into the DOM HUD (the HUD itself only diffs + renders). */
export class HudPresenter {
  showPlayers = false;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;
  private wasUnderwater = false;
  readonly vitals = new VitalsHud();
  readonly tech = new TechHud();
  private readonly suit = new SuitHud();
  private hotbar: Hotbar | null = null;
  private readonly widgets = new Widgets();
  private readonly compass = new CompassHud(document.querySelector("#hud") ?? document.body);
  private readonly alarm: HazardAlarm;

  constructor(
    private readonly hud: HUD,
    private readonly renderer: Renderer,
    private readonly chunks: ChunkManager,
    private readonly remotes: RemotePlayers,
    private readonly frameMs: () => number,
    audio: Audio,
    /** The room's hour, 0..1. */
    private readonly day: () => number,
  ) {
    this.alarm = new HazardAlarm(audio);
  }

  update(s: Session, dt: number, underwater: boolean) {
    this.widgets.update(s, dt);
    const hud = this.hud;
    if (underwater !== this.wasUnderwater) {
      this.wasUnderwater = underwater;
      hud.setUnderwater(underwater);
    }
    hud.setTarget(s.mining.target);
    hud.setPrompt(s.interaction.prompt);
    this.hotbar ??= new Hotbar(this.renderer.gl, s.self.hue);
    const placing = s.hotbar.placingItem !== null;
    hud.setPlacing(placing);
    this.hotbar.update(s.hotbar.slots, s.inventory, s.hotbar.active, placing, s.hotbar.favorites);
    this.vitals.set(s.health);
    this.tech.set(s.tech);
    const jet = s.gear.back === "hoverpack" ? s.jetpack.hover.reserve : s.gear.back ? s.jetpack.charge : null;
    const suit = { health: s.health, gear: s.gear, light: s.flashlight.on };
    this.suit.set({ ...suit, day: this.day(), jet, burning: s.jetpack.thrusting });
    this.alarm.update(dt, s.health);
    const scan = s.scanner;
    const deposits = scan.found
      .filter((f) => scan.age >= f.at)
      .map((f) => ({
        x: f.x,
        z: f.z,
        color: COLORS[f.type],
        tag: ITEMS[RESOURCE_NODES[f.type].item].short.toUpperCase(),
      }));
    const marks = compassMarks(
      s.player.pos,
      s.machines.footprints(),
      s.marks.active(),
      deposits,
      s.cores.marks(s.player.pos),
    );
    for (const a of s.frontier.anomalies.marks(s.player.pos))
      marks.push({ kind: "capsule", tag: t("hud.tagAnomaly"), x: a.x, z: a.z, color: "#b39bff" });
    for (const r of s.rovers.all.values())
      if (r.driver !== s.self.id)
        marks.push({
          kind: "rover",
          tag: r.kind ? t("hud.tagHover") : t("hud.tagRover"),
          x: r.x,
          z: r.z,
          color: r.kind ? "#b39bff" : "#ffc04a",
        });
    for (const c of s.frontier.capsules.marks(s.player.pos))
      marks.push({ kind: "capsule", tag: t("hud.tagCapsule"), x: c.x, z: c.z, color: "#ffb347" });
    for (const pin of s.map.pins.list)
      marks.push({ kind: "pin", tag: pin.name, color: colors[pin.color]!, x: pin.x, z: pin.z });
    this.compass.update(s.player.pos, s.player.yaw, marks);
    hud.setPlayers(s.self, this.remotes.list(), this.showPlayers, s.room);

    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
    if (!hud.debugVisible) return hud.setDebug(null);
    const info = this.renderer.gl.info.render;
    hud.setDebug({
      fps: this.fps,
      ms: this.frameMs(),
      calls: info.calls,
      tris: info.triangles,
      res: this.renderer.resolutionScale,
      ping: s.net.rtt,
      pos: s.player.pos,
      players: this.remotes.list().length + 1,
      chunks: this.chunks.loadedCount,
      pending: this.chunks.pending,
    });
  }
}
