import * as THREE from "three";
import { advanceDay, DAY_START, nightFactor, sunDirection, sunHeight, wrapDay } from "../../shared/world/dayCycle";
import { solar } from "./atmo/air";
import type { Lighting } from "./Lighting";
import type { Sky } from "./sky/Sky";

const smooth = THREE.MathUtils.smoothstep;
const c = (hex: string) => new THREE.Color(hex);
/** Day, dusk/dawn and night versions of everything the hour tints. */
const LOOK = {
  zenith: [c("#2b63b8"), c("#3b3f86"), c("#0c1030")],
  horizon: [c("#b5cfe3"), c("#f2a477"), c("#2c2858")],
  ground: [c("#5d6a6e"), c("#5a4a50"), c("#151422")],
  sun: [c("#fff1d6"), c("#ffb070"), c("#ffb070")],
  hemiSky: [c("#bcd6ff"), c("#e2a894"), c("#4656b0")],
  hemiGround: [c("#6b5a44"), c("#5a4038"), c("#221c36")],
  clouds: [c("#ffffff"), c("#ffc29a"), c("#262b4a")],
} as const;
type Tint = keyof typeof LOOK;
/** Night key light from the disk or the legacy planet, balanced against the violet hemisphere. */
const DISK_LIGHT = c("#ffb48f");
const GIANT_LIGHT = c("#a3a6ff");
const SUN_LIGHT = c("#fff0d8");
const ENV = 0.55;

/**
 * The room's hour on screen. It runs the solar clock locally (the server resends it every 30 s) and each frame moves
 * the sun, tints sky, fog and ambient from day through a warm dusk to a violet night lit by the disk (the
 * factory stays readable and its screens and lamps glow), and turns the stars on.
 */
export class DayNight {
  time = DAY_START;
  private readonly dir = new THREE.Vector3();

  constructor(
    private readonly lighting: Lighting,
    private readonly sky: Sky,
    private readonly scene: THREE.Scene,
    /** The clean-air fog color (toxic zones tint from it). */
    private readonly fog: THREE.Color,
  ) {
    this.update(0);
  }

  /** The server's clock (on joining and every resync). */
  set(t: number) {
    this.time = wrapDay(t);
  }

  /** 0 by day, 1 in the dark night. */
  get night() {
    return nightFactor(this.time);
  }

  update(dt: number) {
    this.time = advanceDay(this.time, dt);
    const h = sunHeight(this.time);
    const night = nightFactor(this.time);
    // Dusk and dawn: warm while the sun is near the horizon, fading into the night.
    const dusk = smooth(-Math.abs(h), -0.4, 0) * (1 - night);
    const tint = (k: Tint, out: THREE.Color) => out.copy(LOOK[k][0]).lerp(LOOK[k][1], dusk).lerp(LOOK[k][2], night);
    const s = sunDirection(this.time, this.dir);
    this.sky.sunNow.set(s.x, s.y, s.z);
    tint("zenith", this.sky.zenith);
    tint("horizon", this.sky.horizon);
    tint("ground", this.sky.ground);
    tint("sun", this.sky.sunColor);
    tint("clouds", this.sky.cloudLight);
    this.sky.uniforms.uNight!.value = night;
    this.fog.copy(this.sky.horizon);
    solar.value.copy(this.sky.sunNow);

    const L = this.lighting;
    tint("hemiSky", L.hemi.color);
    tint("hemiGround", L.hemi.groundColor);
    L.hemi.intensity = 0.35 + (this.sky.legacy ? 0.3 : 0.48) * night;
    // By day the sun; once it is down, the orbital glow (both are dim around the switch, so it doesn't show).
    if (h > 0) {
      L.point(this.dir.set(s.x, s.y, s.z));
      L.sun.color.copy(SUN_LIGHT).lerp(this.sky.sunColor, dusk * 0.8);
      L.sun.intensity = 3.4 * smooth(h, 0, 0.22);
    } else {
      L.point(this.sky.giantDir);
      L.sun.color.copy(this.sky.legacy ? GIANT_LIGHT : DISK_LIGHT);
      L.sun.intensity = (this.sky.legacy ? 0.75 : 0.49) * night;
    }
    this.scene.environmentIntensity = ENV * (0.2 + 0.8 * (1 - night));
  }
}
