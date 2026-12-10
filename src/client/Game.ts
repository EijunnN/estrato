import * as THREE from "three";
import { WORLD } from "../shared/data/constants";
import type { TechId } from "../shared/data/tech";
import type { WorldGen } from "../shared/world/worldgen";
import type { Settings } from "./app/settings";
import type { Audio } from "./audio/Audio";
import { CampaignClient } from "./campaign/CampaignClient";
import { ChatClient } from "./chat/ChatClient";
import { Input } from "./core/Input";
import { Loop } from "./core/Loop";
import type { NetClient } from "./net/NetClient";
import { RemotePlayers } from "./remote/RemotePlayers";
import { MenuCamera } from "./render/MenuCamera";
import type { QualitySettings } from "./render/Quality";
import { Renderer } from "./render/Renderer";
import { bindSessionNetwork } from "./session/bindNetwork";
import { netFlags, updatePlay } from "./session/playFrame";
import { createSession, type Session, type Welcome } from "./session/Session";
import { HUD } from "./ui/hud/HUD";
import { HudPresenter } from "./ui/hud/HudPresenter";
import { WorldScene } from "./world/WorldScene";

/**
 * Composition root. The world is built from the room seed *before* connecting,
 * so the main menu shows the real, live world behind it (cinematic camera);
 * joining drops the player into it and wires the network.
 */
export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(78, 1, 0.05, 1500);
  readonly renderer: Renderer;
  readonly input: Input;
  readonly hud = new HUD();
  readonly loop: Loop;
  world: WorldScene | null = null;
  session: Session | null = null;
  /** Reload the pause screen's sliders from the settings (set once the pause screen is bound). */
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

  /** Deterministic generator of the loaded world (null until `loadWorld`). */
  get gen(): WorldGen | null {
    return this.world?.world ?? null;
  }

  applySettings(s: Settings) {
    this.settings = s;
    this.input.sensitivity = 0.0022 * s.sensitivity;
    this.input.invertY = s.invertY;
    this.audio.setVolume(s.volume, s.musicVolume);
    if (this.session) this.session.rig.baseFov = s.fov;
  }

  /** Build the world for a seed and preload the area around spawn. */
  loadWorld(seed: number) {
    const w = new WorldScene(this.scene, this.renderer, this.quality, seed);
    this.world = w;
    this.menuCamera = new MenuCamera(this.camera, w.ground, w.lighting.sunDir);
    const frameMs = () => this.loop.frameMs;
    const day = () => w.day.time;
    this.presenter = new HudPresenter(this.hud, this.renderer, w.chunks, this.remotes, frameMs, this.audio, day);
    this.renderer.gl.compile(this.scene, this.camera);
  }

  start() {
    this.loop.start();
  }

  /** Drop the local player into the world and wire up the session. */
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
    scene.day.set(welcome.day);
    for (const p of welcome.players) this.remotes.add(p);
    const revived = () => this.presenter?.vitals.revived();
    const unlocked = (tech: TechId, by: string | null) => this.presenter?.tech.unlocked(tech, by);
    bindSessionNetwork({ session, scene, remotes: this.remotes, hud: this.hud, audio, revived, unlocked });
    this.campaign = new CampaignClient(session, scene, stage, audio, this.hud);
    this.chat = new ChatClient(net, welcome.chat, {
      ...{ canOpen: () => input.locked && !session.menu.isOpen, lock: () => input.requestLock() },
      locked: () => input.locked,
    });

    this.renderer.canvas.addEventListener("click", () => this.input.requestLock());
    this.renderer.beforeRender = (gl) => session.menu.backdrop.capture(gl, stage, camera, session.menu.root);
    document.addEventListener("pointerlockchange", () => {
      const paused = !this.input.locked && !this.chat?.isOpen; // typing in the chat is not a pause
      if (paused) this.pauseSync();
      this.hud.setPaused(paused);
    });
    this.hud.show();
    this.hud.setPaused(!this.input.locked);
  }

  /** Debug/automation hook (used by the screenshot script). */
  debugSetView(x: number, z: number, yaw: number, pitch: number) {
    if (!this.session) return;
    this.session.player.spawn(x, z, yaw);
    this.session.player.pitch = pitch;
  }

  /** Debug/automation hook: open the wrist menu on a page. */
  debugMenu(page: "craft" | "inventory" | "gear" | "map" | "tech" | "guide", x?: number, y?: number) {
    this.session?.menu.pin(page, x, y);
  }

  // ------------------------------------------------------------------ loop
  private fixed(dt: number) {
    const s = this.session;
    if (s) {
      s.player.sprintBlocked = s.mining.active || s.anim.swinging;
      s.player.fixed(dt, this.input);
    }
    this.input.endFixed();
  }

  private frame(dt: number, alpha: number) {
    this.time += dt;
    const s = this.session;
    if (s) this.framePlaying(s, dt, alpha);
    else this.menuCamera?.update(this.time);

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
    s.anim.menuT = menu.openT * (2 - menu.openT);
    this.hud.setHolo(menu.isOpen);
    s.anim.update(dt);

    const p = s.player;
    menu.update(dt, {
      ...{ inventory: s.inventory, queue: s.queue, gear: s.gear, health: s.health, map: s.map, tech: s.tech },
      campaign: s.campaign,
      day: this.world?.day.time ?? 0,
      player: { ...s.self, room: s.room, players: this.remotes.list().length + 1, x: p.pos.x, z: p.pos.z, yaw: p.yaw },
      machines: () => s.machines.footprints(),
      machineById: (id) => s.machines.placed.get(id)?.state,
      cablesOf: (id) => s.machines.cablesOf(id),
      beltsOf: (id) => s.belts.of(id),
      pipesOf: (id) => s.pipes.of(id),
      networkOf: (id) => s.machines.networkOf(id),
    });
    s.viewModel.screen.update(dt, { x: p.pos.x, z: p.pos.z, yaw: p.yaw, inventory: s.inventory });
    s.net.sendState(dt, { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, flags: netFlags(s) });
    this.remotes.update(dt, s.net.renderTime());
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
