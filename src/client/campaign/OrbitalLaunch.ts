import * as THREE from "three";
import type { Audio } from "../audio/Audio";
import type { MachineView } from "../machines/MachineView";
import { launchSound } from "./campaignAudio";
import type { OrbitalStation } from "./finale/OrbitalStation";

/** Seconds: the charge, the climb, the fade; how high the capsule climbs (m). */
const CHARGE = 1.2;
const CLIMB = 6;
const FADE = 1.4;

const CYAN = new THREE.Color(1.6, 5.2, 7);
const AMBER = new THREE.Color(7, 3.6, 0.9);

const additive = (color: THREE.Color, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    ...{ color, transparent: true, opacity, toneMapped: false, fog: false },
    ...{ blending: THREE.AdditiveBlending, depthWrite: false },
  });

/** A soft round glow for the capsule's star-like spark (seen from anywhere on the map). */
function glowTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(160,240,255,0.65)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface Run {
  t: number;
  top: THREE.Vector3;
  view: MachineView | null;
  root: THREE.Group;
  capsule: THREE.Group;
  beam: THREE.Mesh;
  halo: THREE.Mesh;
  pulse: THREE.Mesh;
  spark: THREE.Sprite;
  light: THREE.PointLight;
  height: number;
}

/**
 * A phase going up from a nexus (seen by the whole room): its ring winds up, a cyan-amber pulse climbs the tower,
 * then a lit capsule rides a vertical energy beam hundreds of metres up, bending toward the orbital station, for about six
 * seconds; HDR colours so the bloom flares, most of all at night. The sound plays at the nexus.
 */
export class OrbitalLaunch {
  readonly group = new THREE.Group();
  private readonly runs: Run[] = [];
  private readonly tex = glowTexture();
  get approaching() {
    return this.runs.some((r) => r.t < CHARGE + CLIMB);
  }

  constructor(
    stage: THREE.Object3D,
    private readonly station: OrbitalStation,
    private readonly audio: Audio,
  ) {
    stage.add(this.group);
  }

  /** Launch from a nexus whose top stands at `top` (`height`: its tower, m). */
  start(top: THREE.Vector3, height: number, view: MachineView | null) {
    const root = new THREE.Group();
    const capsule = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, 1.5, 16),
      additive(new THREE.Color(3, 3.4, 3.8)),
    );
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 16), additive(CYAN));
    nose.position.y = 1.15;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 14, 1, true), additive(AMBER, 0.85));
    flame.rotation.x = Math.PI;
    flame.position.y = -2;
    flame.name = "flame";
    capsule.add(body, nose, flame);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 1, 18, 1, true), additive(CYAN, 0.9));
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 1, 24, 1, true), additive(CYAN, 0.16));
    const pulse = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 40), additive(AMBER));
    pulse.rotation.x = Math.PI / 2;
    const spark = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.tex, color: CYAN, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    spark.material.toneMapped = false;
    spark.material.fog = false;
    const light = new THREE.PointLight("#9fe9ff", 0, 90, 1.6);
    root.add(capsule, beam, halo, pulse, spark, light);
    this.group.add(root);
    const run = { t: 0, top: top.clone(), view, root, capsule, beam, halo, pulse, spark, light, height };
    this.runs.push(run);
    this.place(run);
    launchSound(this.audio, { x: top.x, y: top.y, z: top.z });
  }

  update(dt: number) {
    for (const r of [...this.runs]) {
      if (r.t < CHARGE + CLIMB && r.t + dt >= CHARGE + CLIMB) this.station.pulseDock(false);
      r.t += dt;
      this.place(r);
      if (r.t < CHARGE + CLIMB + FADE) continue;
      if (r.view) r.view.ringBoost = 0;
      this.group.remove(r.root);
      r.root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) (o.material as THREE.Material).dispose();
      });
      this.runs.splice(this.runs.indexOf(r), 1);
    }
  }

  private place(r: Run) {
    const charge = Math.min(1, r.t / CHARGE);
    const s = Math.max(0, Math.min(1, (r.t - CHARGE) / CLIMB));
    const fade = 1 - Math.max(0, Math.min(1, (r.t - CHARGE - CLIMB) / FADE));
    if (r.view) r.view.ringBoost = r.t < CHARGE + 2 ? 14 * charge : 14 * fade;
    // The capsule: on the tower while it charges, then up (eased in) and over toward the station.
    const path = (t: number) => {
      const p = r.top.clone().lerp(this.station.root.position, t ** 3);
      p.y += 1.2 + 680 * t * t * (1 - t);
      return p;
    };
    const pos = path(s),
      ahead = path(s + 0.01);
    r.capsule.position.copy(pos);
    r.capsule.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ahead.sub(pos).normalize());
    r.capsule.scale.setScalar(1 + 0.25 * charge);
    const flame = r.capsule.getObjectByName("flame");
    if (flame) flame.scale.set(1, s > 0 ? 1.6 + Math.sin(r.t * 60) * 0.25 : 0.01, 1);
    // The beam from the tower's foot up to the capsule; the halo around it; the pulse climbing the tower.
    const base = r.top.clone().add(new THREE.Vector3(0, -r.height, 0));
    const span = pos.clone().sub(base);
    const len = Math.max(0.1, span.length());
    for (const [mesh, k] of [
      [r.beam, 1],
      [r.halo, 1.1],
    ] as const) {
      mesh.position.copy(base).addScaledVector(span, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.clone().normalize());
      mesh.scale.set(k * (0.6 + charge * 0.6), len, k * (0.6 + charge * 0.6));
      (mesh.material as THREE.MeshBasicMaterial).opacity = (mesh === r.beam ? 0.75 : 0.16) * charge * fade;
    }
    const lap = (r.t * 1.4) % 1;
    r.pulse.position.copy(base).add(new THREE.Vector3(0, r.height * lap, 0));
    r.pulse.scale.setScalar(1 + lap * 0.4);
    const pm = r.pulse.material as THREE.MeshBasicMaterial;
    pm.color.copy(CYAN).lerp(AMBER, lap);
    pm.opacity = (1 - lap) * (r.t < CHARGE + 1.5 ? 1 : 0);
    // A star-like spark that stays visible however high it goes; the light on the ground at ignition.
    r.spark.position.copy(pos);
    r.spark.scale.setScalar((6 + len * 0.05) * fade * (0.5 + charge * 0.5));
    r.light.position.copy(pos);
    r.light.intensity = (r.t < CHARGE ? 30 * charge : 260 * Math.max(0, 1 - (r.t - CHARGE) / 2.5)) * fade;
  }
}
