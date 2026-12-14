import * as THREE from "three";
import { t } from "../../shared/i18n/t";
import { damp } from "../../shared/util/math";
import type { Audio } from "../audio/Audio";
import { ZipAudio } from "../audio/zipAudio";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import type { InteractPrompt } from "../systems/Interaction";
import type { Particles } from "../systems/Particles";

const _h = new THREE.Vector3();
const _back = new THREE.Vector3();

/**
 * The zipline each frame on foot: offer "[F] Tirolina" next to a cable (F hooks on), and while riding say how to let
 * go. Returns the prompt to show, or null when the zipline has nothing to say (other prompts may show).
 */
export function zipPrompt(s: Session, input: Input, o: THREE.Vector3, d: THREE.Vector3): InteractPrompt | null {
  const z = s.zipline;
  if (z.riding) return { key: "F", label: t("prompts.zipRelease", { speed: Math.round(z.speed) }) };
  z.scan(s.player, o, d);
  if (!z.near) return null;
  if (input.pressed("inspect") && z.grab(s.player)) s.zipFx.hook();
  return { key: "F", label: t("prompts.zipline") };
}

/** What riding a zipline looks and sounds like: sparks off the pulley and its hiss, livelier on a live cable. */
export class ZipFx {
  private readonly sound: ZipAudio;

  constructor(
    private readonly audio: Audio,
    private readonly particles: Particles,
  ) {
    this.sound = new ZipAudio(audio);
  }

  /** The pulley clamps on. */
  hook() {
    this.audio.ui("click");
    this.audio.tone(320, 0.08, 0.05, "square");
  }

  update(s: Session, dt: number) {
    const z = s.zipline;
    this.sound.update(dt, z.riding ? z.speed : 0, z.live);
    s.anim.hangT = damp(s.anim.hangT, z.riding ? 1 : 0, 10, dt);
    s.viewModel.hold(s.anim.hangT > 0.4);
    if (!z.riding || !z.hands(_h)) return;
    if (Math.random() > (z.live ? 0.9 : 0.45) * dt * 60) return;
    _back.copy(s.player.vel).normalize().negate();
    _back.y += 0.3;
    this.particles.zipSparks(_h, _back, z.live);
  }
}
