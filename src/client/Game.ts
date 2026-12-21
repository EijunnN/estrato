import * as THREE from "three";
import { WORLD } from "../shared/data/constants";
import type { TechId } from "../shared/data/tech";
import type { WorldGen } from "../shared/world/worldgen";
import type { Settings } from "./app/settings";
import type { Audio } from "./audio/Audio";
import { Aura } from "./aura/Aura";
import { CampaignClient } from "./campaign/CampaignClient";
import { ChatClient } from "./chat/ChatClient";
import { controls } from "./control/Console";
import { Input } from "./core/Input";
import { Loop } from "./core/Loop";
import { bindPlayFocus } from "./core/playFocus";
import { HorizonClient as OrbitClient } from "./horizon/HorizonClient";
import type { NetClient } from "./net/NetClient";
import { RemotePlayers } from "./remote/RemotePlayers";
import { MenuCamera } from "./render/MenuCamera";
import type { QualitySettings } from "./render/Quality";
import { Renderer } from "./render/Renderer";
import { bindSessionNetwork } from "./session/bindNetwork";
import { menuFrame } from "./session/menuFrame";
import { netFlags, updatePlay } from "./session/playFrame";
import { createSession, type Session, type Welcome } from "./session/Session";
import { HUD } from "./ui/hud/HUD";
import { HudPresenter } from "./ui/hud/HudPresenter";
import { WorldScene } from "./world/WorldScene";

export class Game {
  private orbit?: OrbitClient;
  private aura?: Aura;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(78, 1, 0.05, 1500);
  readonly renderer: Renderer;
  readonly input: Input;
  readonly hud = new HUD();
  readonly loop: Loop;
  world: WorldScene | null = null;
  session: Session | null = null;
  pauseSync: () => void = () => {};

  private readonly remotes = new RemotePlayers();
  private menuCamera: MenuCamera | null = null;
  private presenter: HudPresenter | null = null;
  private campaign: CampaignClient | null = null;
  chat: ChatClient | null = null;
  private readonly players: THREE.Vector3[] = [];
  private readonly forward = new THREE.Vector3();
  private time = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly quality: QualitySettings,
    readonly audio: Audio,
    private settings: Settings,
  ) {
    this.scene.add(this.camera, this.remotes.group);
    this.renderer = new Renderer(canvas, this.scene, this.camera, quality);
    this.input = new Input(canvas);
    this.applySettings(settings);
    this.loop = new Loop({ fixed: (dt) => this.fixed(dt), frame: (dt, a) => this.frame(dt, a) });
  }

  get gen(): WorldGen | null {
    return this.world?.world ?? null;
  }

  applySettings(s: Settings) {
    this.settings = s;
    this.renderer.setAo(s.ao ?? this.quality.ao);
    this.input.sensitivity = 0.0022 * s.sensitivity;
    this.input.invertY = s.invertY;
    this.audio.setVolume(s.volume, s.musicVolume, s.effectsVolume, s.ambientVolume);
    if (this.session) this.session.rig.baseFov = s.fov;
  }

  async loadWorld(seed: number) {
    const w = new WorldScene(this.scene, this.renderer, this.quality, seed);
    this.world = w;
    w.day.set(0.504); // Dusk on the title screen. Join restores the room clock.
    this.menuCamera = new MenuCamera(this.camera, w.ground, w.sky.giantDir);
    const frameMs = () => this.loop.frameMs;
    const day = () => w.day.time;
    this.presenter = new HudPresenter(this.hud, this.renderer, w.chunks, this.remotes, frameMs, this.audio, day);
    await this.renderer.gl.compileAsync(this.scene, this.camera);
  }

  start() {
    this.loop.start();
  }

  join(net: NetClient, welcome: Welcome, name: string, hue: number) {
    const scene = this.world;
    if (!scene) throw new Error("join() before loadWorld()");
    const { camera, audio } = this;
    const input = this.input;
    const who = (id: number) => (id === welcome.id ? { id, name, hue } : this.remotes.get(id)?.info);
    const stage = this.scene;
    const fov = this.settings.fov;
    const gl = this.renderer.gl;
    const session = createSession({
      ...{ camera, scene, audio, net, input, stage, gl, who, welcome, name, hue, fov, remotes: this.remotes },
      toast: (text, color) => this.hud.toast(text, color),
    });
    this.session = session;
    this.aura = new Aura(session, scene, this.camera, this.settings);
    controls(session, input, welcome);
    this.orbit = new OrbitClient(session, input, welcome, stage, this.remotes, this.aura, this.quality, scene.sky);
    scene.day.set(welcome.day);
    for (const p of welcome.players) this.remotes.add(p);
    const revived = () => this.presenter?.vitals.revived();
    const unlocked = (tech: TechId, by: string | null) => this.presenter?.tech.unlocked(tech, by);
    bindSessionNetwork({ session, scene, remotes: this.remotes, hud: this.hud, audio, revived, unlocked });
    const players = () => this.remotes.list().length + 1;
    this.campaign = new CampaignClient(session, scene, stage, audio, this.hud, input, players);
    this.chat = new ChatClient(net, welcome.chat, {
      canOpen: () => input.locked && !session.menu.isOpen,
      lock: () => input.requestLock(),
    });
    this.renderer.canvas.addEventListener("click", () => this.input.requestLock());
    this.renderer.beforeRender = (gl) => session.menu.backdrop.capture(gl, stage, camera, session.menu.root);
    this.hud.show();
    bindPlayFocus(
      input,
      () => !!this.chat?.isOpen || !!this.campaign?.summary.dialog.open || !document.getElementById("status")?.hidden,
      (open) => {
        if (open) this.pauseSync();
        this.hud.setPaused(open);
      },
    );
  }

  debugSetView(x: number, z: number, yaw: number, pitch: number) {
    if (!this.session) return;
    this.session.player.spawn(x, z, yaw);
    this.session.player.pitch = pitch;
  }

  debugMenu(page: "craft" | "inventory" | "gear" | "map" | "tech" | "guide", x?: number, y?: number) {
    this.session?.menu.pin(page, x, y);
  }

  private fixed(dt: number) {
    const s = this.session;
    if (s && !this.orbit?.busy) {
      s.player.sprintBlocked = s.mining.active || s.anim.swinging;
      if (!s.rovers.driving) s.player.fixed(dt, this.input);
    }
    this.input.endFixed();
  }

  private frame(dt: number, alpha: number) {
    this.time += dt;
    const s = this.session;
    if (this.campaign && this.orbit) this.campaign.station.modules = this.orbit.modules;
    if (this.orbit?.frame(dt, this.renderer.gl)) {
      this.input.endFrame();
      return;
    }
    if (s) {
      if (!this.orbit?.busy) this.framePlaying(s, dt, alpha);
    } else this.menuCamera?.update(this.time);

    this.players.length = 0;
    if (s) this.players.push(s.player.pos);
    this.remotes.positions(this.players);
    this.world?.update(dt, this.time, this.camera.position, this.players);
    this.renderer.render(dt, this.loop.frameMs);
    this.input.endFrame();
  }

  private framePlaying(s: Session, dt: number, alpha: number) {
    const input = this.input;
    const menu = s.menu;
    if (input.pressed("debug")) this.hud.debugVisible = !this.hud.debugVisible;
    updatePlay(s, input, this.camera, dt, alpha);
    this.aura?.update(dt, input);
    s.anim.menuT = menu.openT * (2 - menu.openT);
    this.hud.setHolo(menu.isOpen);
    s.anim.update(dt);

    const p = s.player;
    menuFrame(s, dt, this.world?.day.time ?? 0, this.remotes.list().length + 1);
    s.viewModel.screen.update(dt, { x: p.pos.x, z: p.pos.z, yaw: p.yaw, inventory: s.inventory });
    if (!s.rovers.driving)
      s.net.sendState(dt, { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, flags: netFlags(s) });
    this.remotes.update(dt, s.net.renderTime());
    s.rovers.seat(this.remotes);
    this.campaign?.update(dt);
    this.chat?.update(dt);

    const eye = s.rig.eyePosition;
    this.camera.getWorldDirection(this.forward);
    this.audio.setListener(eye.x, eye.y, eye.z, this.forward.x, this.forward.y, this.forward.z);
    if (this.presenter) {
      this.presenter.showPlayers = input.down("players");
      this.presenter.update(s, dt, eye.y < WORLD.SEA_LEVEL);
    }
  }
}
