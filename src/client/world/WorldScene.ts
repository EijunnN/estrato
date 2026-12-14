import * as THREE from "three";
import { WorldGen } from "../../shared/world/worldgen";
import { cloudTime } from "../render/atmo/cloudShadow";
import { DayNight } from "../render/DayNight";
import { Lighting } from "../render/Lighting";
import type { QualitySettings } from "../render/Quality";
import type { Renderer } from "../render/Renderer";
import { Sky } from "../render/sky/Sky";
import { Particles } from "../systems/Particles";
import { ResourceNodes } from "./deposits/ResourceNodes";
import { Grass } from "./grass/Grass";
import { ToxicGas } from "./hazards/ToxicGas";
import { AmbientMotes } from "./life/AmbientMotes";
import { Landmarks } from "./life/Landmarks";
import { SkyFlock } from "./life/SkyFlock";
import { Colliders } from "./physics/Colliders";
import { depositUniform } from "./rock/rockMaterial";
import { ChunkManager } from "./streaming/ChunkManager";
import { Ground } from "./streaming/Ground";
import { LocalHeightmap } from "./streaming/LocalHeightmap";
import { createTerrainMaterial } from "./terrain/chunkGeometry";
import { Vegetation } from "./vegetation/Vegetation";
import { Water } from "./water/Water";

const DEPOSIT_RANGE = 330;

/**
 * The deterministic world for one seed: environment (sky, light, fog), streamed
 * terrain, vegetation, deposits, grass, water, toxic gas and particles. Knows nothing
 * about players or networking; it just follows a focus point (the camera).
 */
export class WorldScene {
  readonly world: WorldGen;
  readonly ground: Ground;
  readonly colliders = new Colliders();
  readonly lighting: Lighting;
  /** The room's hour: sun, sky, fog and ambient (set from the server's clock). */
  readonly day: DayNight;
  readonly vegetation: Vegetation;
  readonly nodes: ResourceNodes;
  readonly particles: Particles;
  readonly chunks: ChunkManager;
  readonly sky: Sky;
  private readonly heightmap: LocalHeightmap;
  private readonly grass: Grass;
  private readonly water: Water;
  private readonly gas: ToxicGas;
  private readonly motes: AmbientMotes;
  private readonly flock: SkyFlock;
  private readonly landmarks: Landmarks;
  private frameCount = 0;
  private depositTimer = 0;

  constructor(scene: THREE.Scene, renderer: Renderer, quality: QualitySettings, seed: number) {
    this.world = new WorldGen(seed);
    this.ground = new Ground(this.world);

    this.lighting = new Lighting(scene, quality);
    this.sky = new Sky(
      this.lighting.sunDir,
      new URLSearchParams(location.search).get("sky") === "giant",
      quality.level === "high",
    );
    scene.add(this.sky.mesh);
    scene.environment = this.sky.bakeEnvironment(renderer.gl);
    scene.environmentIntensity = 0.55;
    const fog = new THREE.FogExp2(new THREE.Color("#a9c2d6"), 0.0042);
    scene.fog = fog;

    this.vegetation = new Vegetation(this.colliders, this.world, quality);
    const viewRadius = quality.level === "low" ? 5 : quality.level === "medium" ? 6 : 7;
    const vegRadius = quality.level === "low" ? 3 : 4;
    const terrain = createTerrainMaterial();
    this.chunks = new ChunkManager(this.world, this.ground, terrain, this.vegetation, viewRadius, vegRadius);
    this.heightmap = new LocalHeightmap(this.ground);
    this.grass = new Grass(this.heightmap, quality);
    this.water = new Water(this.heightmap, this.sky.giantDir, quality.level === "low", this.sky.legacy);
    this.motes = new AmbientMotes(this.world, this.heightmap, quality);
    this.flock = new SkyFlock(seed, quality);
    this.landmarks = new Landmarks(this.world);
    scene.add(this.motes.mesh, this.flock.mesh, this.landmarks.group);
    this.nodes = new ResourceNodes(this.colliders);
    this.particles = new Particles(this.ground);
    this.gas = new ToxicGas(this.world, this.ground, fog);
    this.day = new DayNight(this.lighting, this.sky, scene, this.gas.clean);
    scene.add(
      this.vegetation.group,
      this.chunks.group,
      this.grass.mesh,
      this.water.mesh,
      this.nodes.group,
      this.particles.group,
      this.gas.group,
    );

    this.chunks.preload(0, 0);
    this.nodes.sync(this.world.depositsNear(0, 0, DEPOSIT_RANGE));
    this.heightmap.update(0, 0, true);
  }

  /** Stream and animate everything around `eye`. `players` push the grass aside. */
  update(dt: number, time: number, eye: THREE.Vector3, players: THREE.Vector3[]) {
    this.chunks.update(eye.x, eye.z);
    this.depositTimer -= dt;
    if (this.depositTimer <= 0) {
      this.depositTimer = 0.5;
      this.nodes.sync(this.world.depositsNear(eye.x, eye.z, DEPOSIT_RANGE));
    }
    if (this.frameCount++ % 15 === 0) this.nodes.nearest(eye.x, eye.z, depositUniform.value);
    this.heightmap.update(eye.x, eye.z);
    this.grass.update(time, eye, players);
    this.water.update(time, eye);
    this.vegetation.update(dt, eye);
    this.nodes.update(dt, time, eye);
    this.particles.update(dt);
    this.day.update(dt);
    cloudTime.value = time;
    this.motes.update(time, eye, this.day.night);
    this.flock.update(time);
    this.landmarks.update();
    this.gas.light = 1 - 0.75 * this.day.night;
    this.gas.update(dt, eye);
    this.sky.update(time, eye);
    this.lighting.update(eye);
  }
}
