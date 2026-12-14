import * as THREE from "three";
import { CHOP, MINING } from "../../shared/data/constants";
import { ITEMS } from "../../shared/data/items";
import { RESOURCE_NODES } from "../../shared/data/resources";
import { t } from "../../shared/i18n/t";
import type { Audio } from "../audio/Audio";
import { impact } from "../audio/feel/materials";
import type { Input } from "../core/Input";
import type { NetClient } from "../net/NetClient";
import type { CameraRig } from "../player/CameraRig";
import type { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import type { ResourceNodes, ResourceNodeView } from "../world/deposits/ResourceNodes";
import type { Ground } from "../world/streaming/Ground";
import { pickTree, type TreeHit } from "../world/vegetation/treeQuery";
import type { Vegetation } from "../world/vegetation/Vegetation";
import type { Particles } from "./Particles";

/** What the crosshair is on (shown in the HUD target panel). */
export interface MiningTarget {
  key: string;
  name: string;
  amount: number;
  capacity: number;
  /** Replaces the "amount / capacity" line. */
  status?: string;
}

/** Strikes a tree of scale `s` needs (mirrors the server's TreeLedger). */
const hitsToFell = (s: number) => Math.max(3, Math.round(CHOP.HITS * s));

/**
 * Hand-mining: aim at a node, hold the button to swing. The strike frame of the
 * animation does the hit test; effects play immediately (client prediction) and
 * the server authoritatively grants ore and updates the node for everyone.
 */
export class MiningSystem {
  metal?: (o: THREE.Vector3, v: THREE.Vector3, r: number) => number;
  target: MiningTarget | null = null;
  /** True while the player is actively mining (replicated as a flag). */
  active = false;
  /** Strikes landed per tree (from the server, everyone's). */
  readonly treeHits = new Map<number, number>();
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
    private readonly vegetation: Vegetation,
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
    const tree = node ? null : this.pickTree();
    this.target = node
      ? {
          key: `n${node.id}:${Math.floor(node.amount)}`,
          name: ITEMS[RESOURCE_NODES[node.spawn.type].item].name,
          amount: Math.floor(node.amount),
          capacity: node.capacity,
        }
      : tree
        ? this.treeTarget(tree)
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

  private treeTarget(tree: TreeHit): MiningTarget {
    const need = hitsToFell(this.treeScale(tree));
    const done = this.treeHits.get(tree.id) ?? 0;
    return {
      key: `t${tree.id}:${done}`,
      name: t("prompts.tree"),
      amount: need - done,
      capacity: need,
      status: t("prompts.chop", { done, need }),
    };
  }

  private treeScale(t: TreeHit): number {
    const m = t.chunk.treeMats;
    const i = t.index * 16;
    return Math.hypot(m[i]!, m[i + 1]!, m[i + 2]!);
  }

  private pickTree(): TreeHit | null {
    this.camera.getWorldDirection(this.dir);
    this.camera.getWorldPosition(this.tmp);
    return pickTree(this.vegetation, this.tmp, this.dir, CHOP.REACH);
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
      if (ok) impact(this.audio, hit.node.spawn.type);
      else this.audio.dullHit();
      this.net.send({ t: "mine", node: hit.node.id });
      return;
    }
    const tree = this.pickTree();
    if (tree) {
      this.particles.oreImpact(tree.point, tree.normal, false);
      this.anim.impact(0.8);
      this.rig.addTrauma(0.22);
      this.audio.wood("chop");
      this.net.send({ t: "chop", tree: tree.id });
      return;
    }
    const distance = this.metal?.(this.tmp, this.dir, MINING.REACH) ?? Infinity;
    if (distance <= MINING.REACH) {
      this.particles.zipSparks(this.tmp.addScaledVector(this.dir, distance), this.tmpN.set(0, 1, 0), true);
      this.anim.impact(0.67);
      impact(this.audio, "metal");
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

  /** Another player's strike on a trunk. */
  remoteChop(treeId: number) {
    for (const c of this.vegetation.chunks.values()) {
      const trunk = c.trunks.get(treeId);
      if (!trunk) continue;
      this.tmp.set(trunk.x, trunk.bottom + 2, trunk.z);
      this.particles.oreImpact(this.tmp, this.tmpN.set(0, 1, 0), false);
      this.audio.wood("chop", this.tmp);
      return;
    }
  }

  /** Another player's strike (from the server). */
  remoteHit(nodeId: number, ok: boolean) {
    const node = this.nodes.views.get(nodeId);
    if (!node) return;
    node.onHit(ok);
    const c = node.center(this.tmp);
    this.particles.oreImpact(c.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, 1, 0), ok);
    if (ok) impact(this.audio, node.spawn.type, c);
    else this.audio.dullHit(c);
  }
}
