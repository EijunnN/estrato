import * as THREE from "three";
import { WORLD } from "../shared/constants";
import { ITEMS, type ItemId } from "../shared/items";
import { PlayerFlags, type Inventory, type PlayerInfo, type ServerMsg } from "../shared/protocol";
import { WorldGen } from "../shared/worldgen";
import type { Audio } from "./audio/Audio";
import { Input } from "./core/Input";
import { Loop } from "./core/Loop";
import { RemotePlayers } from "./entities/RemotePlayers";
import type { NetClient } from "./net/NetClient";
import { CameraRig } from "./player/CameraRig";
import { PlayerController } from "./player/PlayerController";
import { ViewModel } from "./player/ViewModel";
import { ViewModelAnimator } from "./player/ViewModelAnimator";
import { Lighting } from "./render/Lighting";
import type { QualitySettings } from "./render/Quality";
import { Renderer } from "./render/Renderer";
import { Sky } from "./render/Sky";
import type { Settings } from "./settings";
import { Interaction } from "./systems/Interaction";
import { MiningSystem } from "./systems/MiningSystem";
import { Particles } from "./systems/Particles";
import { HUD } from "./ui/HUD";
import { ChunkManager } from "./world/ChunkManager";
import { Colliders } from "./world/Colliders";
import { Grass } from "./world/Grass";
import { Ground } from "./world/Ground";
import { LocalHeightmap } from "./world/LocalHeightmap";
import { depositUniform } from "./world/materials";
import { ResourceNodes } from "./world/ResourceNodes";
import { createTerrainMaterial } from "./world/Terrain";
import { Vegetation } from "./world/Vegetation";
import { Water } from "./world/Water";

type Welcome = Extract<ServerMsg, { t: "welcome" }>;

/** Everything that only exists once the local player has joined a session. */
interface Session {
  net: NetClient;
  self: PlayerInfo;
  room: string;
  player: PlayerController;
  rig: CameraRig;
  viewModel: ViewModel;
  anim: ViewModelAnimator;
  mining: MiningSystem;
  interaction: Interaction;
  inventory: Inventory;
}

/**
 * Composition root. The world is built from the room seed *before* connecting,
 * so the main menu can show the real, live world behind it (cinematic camera);
 * joining just drops the player into it and wires the network.
 */
export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(78, 1, 0.05, 1500);
  readonly renderer: Renderer;
  readonly input: Input;
  readonly hud = new HUD();
  readonly loop: Loop;

  world!: WorldGen;
  private ground!: Ground;
  private chunks!: ChunkManager;
  private heightmap!: LocalHeightmap;
  private colliders = new Colliders();
  private sky!: Sky;
  lighting!: Lighting;
  private grass!: Grass;
  private water!: Water;
  vegetation!: Vegetation;
  nodes!: ResourceNodes;
  private particles!: Particles;
  private remotes = new RemotePlayers();
  session: Session | null = null;

  private time = 0;
  private frameCount = 0;
  private depositTimer = 0;
  private showPlayers = false;
  private readonly tmpPlayers: THREE.Vector3[] = [];
  private readonly focus = new THREE.Vector3();
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;
  private wasUnderwater = false;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly quality: QualitySettings,
    readonly audio: Audio,
    private settings: Settings,
  ) {
    this.scene.add(this.camera);
    this.renderer = new Renderer(canvas, this.scene, this.camera, quality);
    this.input = new Input(canvas);
    this.applySettings(settings);
    this.loop = new Loop({ fixed: (dt) => this.fixed(dt), frame: (dt, a) => this.frame(dt, a) });
  }

  applySettings(s: Settings) {
    this.settings = s;
    this.input.sensitivity = 0.0022 * s.sensitivity;
    this.input.invertY = s.invertY;
    this.audio.setVolume(s.volume);
    if (this.session) this.session.rig.baseFov = s.fov;
  }

  /** Build the deterministic world for a seed and preload the area around spawn. */
  loadWorld(seed: number) {
    this.world = new WorldGen(seed);
    this.ground = new Ground(this.world);

    this.lighting = new Lighting(this.scene, this.quality);
    this.sky = new Sky(this.lighting.sunDir);
    this.scene.add(this.sky.mesh);
    this.scene.environment = this.sky.bakeEnvironment(this.renderer.gl);
    this.scene.environmentIntensity = 0.55;
    this.scene.fog = new THREE.FogExp2(new THREE.Color("#a9c2d6"), 0.0042);

    this.vegetation = new Vegetation(this.colliders);
    this.scene.add(this.vegetation.group);
    const viewRadius = this.quality.level === "low" ? 5 : this.quality.level === "medium" ? 6 : 7;
    const vegRadius = this.quality.level === "low" ? 3 : 4;
    this.chunks = new ChunkManager(this.world, this.ground, createTerrainMaterial(), this.vegetation, viewRadius, vegRadius);
    this.scene.add(this.chunks.group);
    this.heightmap = new LocalHeightmap(this.ground);
    this.grass = new Grass(this.heightmap, this.quality);
    this.scene.add(this.grass.mesh);
    this.water = new Water(this.heightmap);
    this.scene.add(this.water.mesh);
    this.nodes = new ResourceNodes(this.colliders);
    this.scene.add(this.nodes.group);
    this.particles = new Particles(this.ground);
    this.scene.add(this.particles.group);
    this.scene.add(this.remotes.group);

    this.chunks.preload(0, 0);
    this.syncDeposits(0, 0);
    this.heightmap.update(0, 0, true);
    this.renderer.gl.compile(this.scene, this.camera);
  }

  start() {
    this.loop.start();
  }

  /** Drop the local player into the world and wire up the session. */
  join(net: NetClient, w: Welcome, name: string, hue: number) {
    const self: PlayerInfo = { id: w.id, name, hue };
    for (const [id, amount] of w.nodes) this.nodes.setAmount(id, amount);
    for (const id of w.taken) this.vegetation.taken.add(id);
    this.vegetation.markBranchesDirty();

    let rig!: CameraRig;
    let anim!: ViewModelAnimator;
    const player = new PlayerController(this.ground, this.colliders, {
      onJump: () => {
        rig.onJump();
        anim.onJump();
        this.audio.jump();
      },
      onLand: (impact) => {
        rig.onLand(impact);
        anim.onLand(impact);
        if (impact > 2) this.audio.land(impact);
      },
      onStep: (_foot, intensity) => (player.waterDepth > 0.05 ? this.audio.splash(intensity) : this.audio.footstep(intensity)),
    });
    // Spawn near the origin, facing the starter ore field.
    const a = Math.random() * Math.PI * 2;
    const sx = Math.cos(a) * 3, sz = Math.sin(a) * 3;
    const first = this.world.depositsNear(0, 0, 60)[0];
    const yaw = first ? Math.atan2(-(first.x - sx), -(first.z - sz)) : 0;
    player.spawn(sx, sz, yaw);
    rig = new CameraRig(this.camera, player);
    rig.baseFov = this.settings.fov;
    const viewModel = new ViewModel(hue);
    this.camera.add(viewModel.root);
    anim = new ViewModelAnimator(viewModel, player);
    const mining = new MiningSystem(this.camera, this.nodes, this.ground, anim, rig, this.particles, this.audio, net);
    const interaction = new Interaction(this.camera, player, this.vegetation, anim, this.audio, net);
    this.session = { net, self, room: w.room, player, rig, viewModel, anim, mining, interaction, inventory: w.inventory };

    for (const p of w.players) this.remotes.add(p);
    net.on("join", ({ player: p }) => {
      this.remotes.add(p);
      this.hud.toast(`${p.name} se unió`, `hsl(${p.hue} 90% 60%)`);
    });
    net.on("leave", ({ id }) => {
      const r = this.remotes.get(id);
      if (r) this.hud.toast(`${r.info.name} salió`, "#888");
      this.remotes.remove(id);
    });
    net.on("snapshot", ({ time, entries }) => this.remotes.pushSnapshot(time, entries, self.id));
    net.on("node", ({ id, amount }) => this.nodes.setAmount(id, amount));
    net.on("hit", ({ player: pid, node, ok }) => {
      if (pid !== self.id) mining.remoteHit(node, ok);
    });
    net.on("inv", ({ inventory }) => {
      const s = this.session!;
      for (const [k, v] of Object.entries(inventory) as [ItemId, number][]) {
        const gained = v - (s.inventory[k] ?? 0);
        if (gained > 0) {
          this.hud.toast(`+${gained} ${ITEMS[k].name}`, ITEMS[k].color);
          this.audio.pickup();
        }
      }
      s.inventory = inventory;
    });
    net.on("disconnected", ({ reason }) => this.hud.setStatus(`Desconectado: ${reason}. Recarga para volver.`));

    const lock = () => this.input.requestLock();
    this.renderer.canvas.addEventListener("click", lock);
    document.querySelector("#pause")!.addEventListener("click", lock);
    document.addEventListener("pointerlockchange", () => this.hud.setPaused(!this.input.locked));
    this.hud.setInventory(w.inventory);
    this.hud.show();
    this.hud.setPaused(!this.input.locked);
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
    else this.frameMenu(dt);

    // World streaming + environment, around whatever the camera is looking from.
    const eye = this.camera.position;
    this.focus.copy(eye);
    this.chunks.update(eye.x, eye.z);
    this.depositTimer -= dt;
    if (this.depositTimer <= 0) {
      this.depositTimer = 0.5;
      this.syncDeposits(eye.x, eye.z);
    }
    if (this.frameCount++ % 15 === 0) this.nodes.nearest(eye.x, eye.z, depositUniform.value);
    this.heightmap.update(eye.x, eye.z);
    this.tmpPlayers.length = 0;
    if (s) this.tmpPlayers.push(s.player.pos);
    this.remotes.positions(this.tmpPlayers);
    this.grass.update(this.time, eye, this.tmpPlayers);
    this.water.update(this.time, eye);
    this.vegetation.update(dt, eye);
    this.nodes.update(dt, this.time, eye);
    this.particles.update(dt);
    this.sky.update(this.time, eye);
    this.lighting.update(eye);

    this.renderer.render(dt, this.loop.frameMs);
    this.input.endFrame();
  }

  private syncDeposits(x: number, z: number) {
    this.nodes.sync(this.world.depositsNear(x, z, 330));
  }

  /** Slow cinematic drift over the landscape toward the gas giant. */
  private frameMenu(dt: number) {
    void dt;
    const t = this.time;
    const sun = this.lighting.sunDir;
    const giantAz = Math.atan2(sun.z, sun.x) + (112 * Math.PI) / 180;
    const back = giantAz + Math.PI;
    const px = Math.cos(back) * 30 + Math.sin(t * 0.05) * 18;
    const pz = Math.sin(back) * 30 + Math.cos(t * 0.04) * 18;
    const py = Math.max(this.ground.height(px, pz), WORLD.SEA_LEVEL) + 7 + Math.sin(t * 0.07) * 1.5;
    this.camera.position.set(px, py, pz);
    // Look a bit left of the giant so it sits in the free right third of the screen.
    const yaw = giantAz - 0.78 + Math.sin(t * 0.03) * 0.08;
    const target = new THREE.Vector3(px + Math.cos(yaw) * 100, py + 30 + Math.sin(t * 0.05) * 4, pz + Math.sin(yaw) * 100);
    this.camera.lookAt(target);
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
  }

  private framePlaying(s: Session, dt: number, alpha: number) {
    const input = this.input;
    const [dx, dy] = input.consumeLook();
    s.player.look(dx, dy);
    s.anim.addLook(dx, dy);
    if (input.pressed("inspect")) s.anim.inspect();
    if (input.pressed("holster")) s.anim.toggleHolster();
    if (input.pressed("debug")) this.hud.debugVisible = !this.hud.debugVisible;
    this.showPlayers = input.down("players");

    s.rig.update(dt, alpha);
    s.mining.update(input);
    s.interaction.update(input);
    s.anim.update(dt);

    const p = s.player;
    let flags = 0;
    if (p.grounded) flags |= PlayerFlags.Grounded;
    if (p.crouching) flags |= PlayerFlags.Crouching;
    if (p.sprinting) flags |= PlayerFlags.Sprinting;
    if (s.mining.active || s.anim.swinging) flags |= PlayerFlags.Mining;
    if (s.anim.holstered) flags |= PlayerFlags.Holstered;
    s.net.sendState(dt, { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, pitch: p.pitch, flags });
    this.remotes.update(dt, s.net.renderTime());

    const eye = s.rig.eyePosition;
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    this.audio.setListener(eye.x, eye.y, eye.z, fwd.x, fwd.y, fwd.z);
    const under = eye.y < WORLD.SEA_LEVEL;
    if (under !== this.wasUnderwater) {
      this.wasUnderwater = under;
      this.hud.setUnderwater(under);
    }

    this.hud.setTarget(s.mining.target);
    this.hud.setPrompt(s.interaction.prompt);
    this.hud.setInventory(s.inventory);
    this.hud.setPlayers(s.self, this.remotes.list(), this.showPlayers, s.room);
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAcc;
      this.fpsAcc = this.fpsFrames = 0;
    }
    if (this.hud.debugVisible) {
      const info = this.renderer.gl.info.render;
      this.hud.setDebug({
        fps: this.fps,
        ms: this.loop.frameMs,
        calls: info.calls,
        tris: info.triangles,
        res: this.renderer.resolutionScale,
        ping: s.net.rtt,
        pos: p.pos,
        players: this.remotes.list().length + 1,
        chunks: this.chunks.loadedCount,
        pending: this.chunks.pending,
      });
    } else this.hud.setDebug(null);
  }

  /** Debug/automation hook (used by the screenshot script). */
  debugSetView(x: number, z: number, yaw: number, pitch: number) {
    if (!this.session) return;
    this.session.player.spawn(x, z, yaw);
    this.session.player.pitch = pitch;
  }
}
