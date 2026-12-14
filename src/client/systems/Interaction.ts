import * as THREE from "three";
import { PICKUP } from "../../shared/data/constants";
import { ITEMS } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import type { BranchSpawn } from "../../shared/world/vegetation";
import type { Audio } from "../audio/Audio";
import { cue } from "../audio/feel/cues";
import type { Input } from "../core/Input";
import type { NetClient } from "../net/NetClient";
import type { CoreCrystals } from "../overclock/CoreCrystals";
import type { PlayerController } from "../player/PlayerController";
import type { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import type { Vegetation } from "../world/vegetation/Vegetation";

export interface InteractPrompt {
  key: string;
  label: string;
  subtitle?: string;
  progress?: number;
}

/**
 * "Look at it and press E" interactions: Stratic Cores (the server confirms with `cores`) and branch piles (fuel).
 * Picks the pile closest to the crosshair within reach, predicts the pickup locally and
 * lets the server confirm (it broadcasts `taken` to everyone).
 */
export class Interaction {
  prompt: InteractPrompt | null = null;
  /** The floating cores (set once the session has them). */
  cores: CoreCrystals | null = null;
  /** The gravity anomalies' orbiting fragments. */
  anomalies: { aimed(eye: THREE.Vector3, fwd: THREE.Vector3): number | null } | null = null;
  private target: BranchSpawn | null = null;
  private readonly fwd = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly player: PlayerController,
    private readonly vegetation: Vegetation,
    private readonly anim: ViewModelAnimator,
    private readonly audio: Audio,
    private readonly net: NetClient,
  ) {
    net.on("taken", ({ id }) => {
      this.vegetation.taken.add(id);
      this.vegetation.markBranchesDirty();
    });
    net.on("respawn", ({ ids }) => {
      for (const id of ids) this.vegetation.taken.delete(id);
      this.vegetation.markBranchesDirty();
    });
  }

  /** Something picked up by hand elsewhere (an item off a belt): the grab and its sound. */
  grab() {
    this.anim.grab();
    cue(this.audio, "pickup");
  }

  update(input: Input) {
    this.camera.getWorldDirection(this.fwd);
    const eye = this.camera.position;
    const core = this.cores?.aimed(eye, this.fwd, this.player.pos);
    const shard = core ? null : (this.anomalies?.aimed(eye, this.fwd) ?? null);
    if (core || shard !== null) {
      if (this.target) this.vegetation.setHighlight(null);
      this.target = null;
      this.prompt = {
        key: "E",
        label: core ? t("prompts.pick", { name: ITEMS.overclock_core.name }) : t("prompts.pickShard"),
      };
      if (!input.pressed("interact")) return;
      this.cores?.pick(core?.id ?? shard ?? 0);
      this.anim.grab();
      this.audio.pickup();
      return;
    }
    let best: BranchSpawn | null = null;
    let bestScore = 0.82; // min cos angle to crosshair
    for (const b of this.vegetation.nearbyBranches) {
      if (Math.hypot(b.x - this.player.pos.x, b.z - this.player.pos.z) > PICKUP.REACH) continue;
      this.to.set(b.x - eye.x, b.y + 0.08 - eye.y, b.z - eye.z).normalize();
      const score = this.to.dot(this.fwd);
      if (score > bestScore) {
        bestScore = score;
        best = b;
      }
    }
    if (best !== this.target) {
      this.target = best;
      this.vegetation.setHighlight(best);
    }
    this.prompt = best ? { key: "E", label: t("prompts.pick", { name: ITEMS.branches.name }) } : null;

    if (best && input.pressed("interact")) {
      this.net.send({ t: "pickup", id: best.id });
      this.vegetation.taken.add(best.id);
      this.vegetation.markBranchesDirty();
      this.vegetation.setHighlight(null);
      this.target = null;
      this.prompt = null;
      this.anim.grab();
      this.audio.branches();
    }
  }
}
