import * as THREE from "three";
import { MINING } from "../../shared/data/constants";
import { ITEMS, RESOURCE_NODES } from "../../shared/data/items";
import type { Audio } from "../audio/Audio";
import type { Input } from "../core/Input";
import type { NetClient } from "../net/NetClient";
import type { CameraRig } from "../player/CameraRig";
import type { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import type { ResourceNodes, ResourceNodeView } from "../world/deposits/ResourceNodes";
import type { Ground } from "../world/streaming/Ground";
import type { Particles } from "./Particles";

export interface MiningTarget {
  node: ResourceNodeView;
  name: string;
  amount: number;
  capacity: number;
}

/**
 * Hand-mining: aim at a node, hold the button to swing. The strike frame of the
 * animation does the hit test; effects play immediately (client prediction) and
 * the server authoritatively grants ore and updates the node for everyone.
 */
export class MiningSystem {
  target: MiningTarget | null = null;
  /** True while the player is actively mining (replicated as a flag). */
  active = false;
  private highlighted: ResourceNodeView | null = null;
  private readonly dir = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly tmpN = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly nodes: ResourceNodes,
    private readonly grid: Ground,
    private readonly anim: ViewModelAnimator,
    private readonly rig: CameraRig,
    private readonly particles: Particles,
    private readonly audio: Audio,
    private readonly net: NetClient,
  ) {
    anim.onStrike = () => this.strike();
  }

  update(input: Input) {
    const hit = this.pickFromCamera();
    const node = hit?.node ?? null;
    if (node !== this.highlighted) {
      this.highlighted?.setHighlighted(false);
      node?.setHighlighted(true);
      this.highlighted = node;
    }
    this.target = node
      ? {
          node,
          name: ITEMS[RESOURCE_NODES[node.spawn.type].item].name,
          amount: Math.floor(node.amount),
          capacity: node.capacity,
        }
      : null;

    this.active = input.down("primary") && !this.anim.holstered;
    if (this.active) this.anim.swing();
    if (this.active || this.anim.swinging) this.audioWhooshGate();
  }

  private whooshArmed = true;
  private audioWhooshGate() {
    if (this.anim.swinging && this.whooshArmed) {
      this.whooshArmed = false;
      setTimeout(() => this.audio.whoosh(), MINING.SWING_INTERVAL * 1000 * 0.28);
      setTimeout(() => (this.whooshArmed = true), MINING.SWING_INTERVAL * 1000);
    }
  }

  private pickFromCamera() {
    this.camera.getWorldDirection(this.dir);
    this.camera.getWorldPosition(this.tmp);
    return this.nodes.pick(this.tmp, this.dir, MINING.REACH);
  }

  /** Contact frame of the swing animation. */
  private strike() {
    const hit = this.pickFromCamera();
    if (hit) {
      const ok = hit.node.amount >= 1;
      hit.node.onHit(ok);
      this.particles.oreImpact(hit.point, hit.normal, ok);
      this.anim.impact(1);
      this.rig.addTrauma(0.32);
      this.rig.kick(-0.6);
      if (ok) this.audio.oreHit();
      else this.audio.dullHit();
      this.net.send({ t: "mine", node: hit.node.id });
      return;
    }
    // Missed the node: check for ground in reach for a softer thud.
    this.camera.getWorldDirection(this.dir);
    this.camera.getWorldPosition(this.tmp);
    for (let d = 0.3; d <= MINING.REACH; d += 0.1) {
      this.tmpN.copy(this.tmp).addScaledVector(this.dir, d);
      if (this.tmpN.y <= this.grid.height(this.tmpN.x, this.tmpN.z)) {
        this.particles.groundPuff(this.tmpN);
        this.anim.impact(0.5);
        this.rig.addTrauma(0.12);
        this.audio.dullHit();
        return;
      }
    }
  }

  /** Another player's strike (from the server). */
  remoteHit(nodeId: number, ok: boolean) {
    const node = this.nodes.views.get(nodeId);
    if (!node) return;
    node.onHit(ok);
    const c = node.center(this.tmp);
    this.particles.oreImpact(c.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, 1, 0), ok);
    if (ok) this.audio.oreHit(c);
    else this.audio.dullHit(c);
  }
}
