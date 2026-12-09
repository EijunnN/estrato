import * as THREE from "three";
import type { PlayerInfo } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import type { NetClient } from "../net/NetClient";
import { disposeSprite, textSprite } from "../render/textSprite";
import type { Ground } from "../world/streaming/Ground";

interface Mark {
  who: PlayerInfo;
  root: THREE.Group;
  beam: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  label: THREE.Sprite;
  age: number;
}

const LIFE = 6;
const RANGE = 120;
const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, 40, 8, 1, true).translate(0, 20, 0);
const ringGeo = new THREE.RingGeometry(0.7, 0.85, 40).rotateX(-Math.PI / 2);

/**
 * Pings (T): point at a spot and everyone sees a beam of light there in your
 * color with your name for a few seconds ("put it here", "look at this").
 */
export class Marks {
  readonly group = new THREE.Group();
  private readonly marks: Mark[] = [];
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly ground: Ground,
    private readonly net: NetClient,
    private readonly audio: Audio,
  ) {}

  /** Check the key (unless `ping` is off: T switches belt and pipe routing); send a ping at the spot under the crosshair. */
  update(input: Input, dt: number, ping = true) {
    if (ping && input.pressed("mark")) {
      this.camera.getWorldPosition(this.o);
      this.camera.getWorldDirection(this.d);
      for (let t = 1; t < RANGE; t += t < 20 ? 0.25 : 1) {
        const x = this.o.x + this.d.x * t;
        const y = this.o.y + this.d.y * t;
        const z = this.o.z + this.d.z * t;
        if (y > this.ground.height(x, z)) continue;
        this.net.send({ t: "mark", x, y: this.ground.height(x, z), z });
        break;
      }
    }
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]!;
      m.age += dt;
      const fade = Math.min(1, m.age * 6) * Math.min(1, (LIFE - m.age) / 1.2);
      m.beam.opacity = 0.55 * fade;
      const pulse = 1 + ((m.age * 1.3) % 1) * 1.6;
      m.ring.scale.setScalar(pulse);
      (m.ring.material as THREE.MeshBasicMaterial).opacity = fade * (1 - ((m.age * 1.3) % 1));
      m.label.material.opacity = fade;
      if (m.age < LIFE) continue;
      this.group.remove(m.root);
      m.beam.dispose();
      (m.ring.material as THREE.Material).dispose();
      disposeSprite(m.label);
      this.marks.splice(i, 1);
    }
  }

  /** Pings still showing, for the map: where, whose, and how much of their life is left (0..1). */
  *active() {
    for (const m of this.marks)
      yield { who: m.who, x: m.root.position.x, z: m.root.position.z, left: 1 - m.age / LIFE };
  }

  /** A ping arrived (ours included). */
  show(who: PlayerInfo, x: number, y: number, z: number) {
    const color = new THREE.Color().setHSL(who.hue / 360, 0.95, 0.6);
    const opts = { color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
    const beam = new THREE.MeshBasicMaterial({ ...opts, opacity: 0 });
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ ...opts, side: THREE.DoubleSide }));
    ring.position.y = 0.08;
    const label = textSprite(who.name, `hsl(${who.hue} 95% 62%)`, 0.6);
    label.material.sizeAttenuation = false; // readable however far the ping is
    label.scale.multiplyScalar(0.06);
    label.position.y = 3.2;
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.add(new THREE.Mesh(beamGeo, beam), ring, label);
    this.group.add(root);
    this.marks.push({ who, root, beam, ring, label, age: 0 });
    this.audio.ui("mark");
  }
}
