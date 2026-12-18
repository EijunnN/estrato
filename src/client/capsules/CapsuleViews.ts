import * as THREE from "three";
import { type CapsuleState, freshCapsule } from "../../shared/capsules/capsule";
import { CAPSULES, type CapsuleSite, CapsuleSites } from "../../shared/capsules/sites";
import { damp } from "../../shared/util/math";
import { FRONTIER_ANCHORS } from "../frontier/frontierModels";
import { frontier } from "../frontier/frontierState";
import { hangCable } from "../machines/cableGeometry";
import { ParticleCloud, puff } from "../machines/fx/ParticleCloud";
import type { Machines } from "../machines/Machines";
import { machineGeometry } from "../machines/machineLibrary";
import { machineMaterial } from "../materials/industrialMaterial";
import { haloTexture } from "../overclock/coreMaterial";
import type { Colliders } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";

/** Wrecks are drawn this far away (m), put on the compass from COMPASS and remembered on the map once within SEEN. */
const SHOW = 340;
const COMPASS = 260;
const SEEN = 90;
const BEAM_LIFE = 10;
const AMBER = new THREE.Color("#ffab2e");
const OPEN = new THREE.Color("#5dff8a");
const FED = new THREE.Color("#4fe0ff");
const beamGeo = new THREE.CylinderGeometry(0.4, 0.4, 80, 10, 1, true).translate(0, 40, 0);
const cableMat = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.7 });

interface View {
  site: CapsuleSite;
  root: THREE.Group;
  hatch: THREE.Mesh;
  lamp: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  cable: THREE.Mesh | null;
  link?: number;
  floors?: Machines["floors"];
  revision?: number;
  angle: number;
  smokeIn: number;
}

/**
 * Crashed orbital capsules in the world (capsules/sites.ts): a scorched hull with an amber beacon that blinks and a
 * thread of smoke until its black box is open (then the hatch swings up and the beacon stays green). A scanner pulse
 * raises a beam over each one in range; a fed socket shows its cable. `aimed` tells Interaction which one E works.
 */
export class CapsuleViews {
  readonly group = new THREE.Group();
  readonly sites: CapsuleSites;
  /** Wrecks the player has been close to (the map keeps them). */
  readonly seen = new Set<number>();
  private readonly shown = new Map<number, View>();
  private readonly smoke = new ParticleCloud(120, "smoke", 0.5);
  private readonly p = puff();
  private near: CapsuleSite[] = [];
  private refreshIn = 0;
  private lastAge = Number.POSITIVE_INFINITY;
  private beamAge = BEAM_LIFE;
  private time = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  constructor(
    private readonly ground: Ground,
    private readonly colliders: Colliders,
    /** The V scanner (its age drops to 0 on a pulse). */
    private readonly scanner: { age: number },
    /** World position of a machine's cable port. */
    private readonly machines: Machines,
  ) {
    this.sites = new CapsuleSites(ground.world);
    this.group.add(this.smoke.mesh);
  }

  state(id: number): CapsuleState {
    return frontier.capsules.get(id) ?? freshCapsule(id);
  }

  update(dt: number, at: { x: number; z: number }) {
    this.time += dt;
    this.refreshIn -= dt;
    if (this.refreshIn <= 0) {
      this.refreshIn = 0.5;
      this.near = this.sites.near(at.x, at.z, SHOW);
      const keep = new Set(this.near.map((c) => c.id));
      for (const id of this.shown.keys()) if (!keep.has(id)) this.drop(id);
      for (const c of this.near) {
        if (!this.shown.has(c.id)) this.add(c);
        if (Math.hypot(c.x - at.x, c.z - at.z) < SEEN) this.seen.add(c.id);
      }
    }
    if (this.scanner.age < this.lastAge) this.beamAge = 0; // a pulse
    this.lastAge = this.scanner.age;
    this.beamAge += dt;
    const beam = this.beamAge < BEAM_LIFE ? 0.5 * Math.min(1, this.beamAge * 2) * (1 - this.beamAge / BEAM_LIFE) : 0;
    for (const v of this.shown.values()) {
      const s = this.state(v.site.id);
      v.angle = damp(v.angle, s.open ? -1.9 : 0, 2.5, dt);
      v.hatch.rotation.x = v.angle;
      const blink = (this.time + v.site.id * 0.37) % 1.5 < 0.4;
      const linked = s.link !== undefined && !s.open;
      const glow = s.pick ? 0.2 : s.open ? 2.4 : linked ? ((this.time * 4) % 1 < 0.5 ? 4 : 0.5) : blink ? 6 : 0.6;
      v.lamp.emissive.copy(s.open ? OPEN : linked && s.fed ? FED : AMBER);
      v.lamp.emissiveIntensity = glow;
      v.halo.material.color.copy(v.lamp.emissive);
      v.halo.material.opacity = Math.min(0.9, glow / 4);
      v.beam.material.opacity = s.pick ? 0 : beam;
      v.beam.visible = !s.pick && beam > 0.01;
      this.wire(v, linked ? s.link : undefined);
      v.smokeIn -= dt;
      if (s.open || v.smokeIn > 0 || Math.hypot(v.site.x - at.x, v.site.z - at.z) > 150) continue;
      v.smokeIn = 0.16 + Math.random() * 0.12;
      const p = this.p;
      [p.x, p.y, p.z] = [v.site.x + Math.random() - 0.5, v.site.y + 1.9, v.site.z + Math.random() - 0.5];
      [p.vx, p.vy, p.vz] = [0.15, 0.9 + Math.random() * 0.4, 0.1];
      Object.assign(p, { life: 3.6, from: 0.6, to: 3, r: 0.13, g: 0.13, b: 0.14, a: 0.5, lift: 0.25, drag: 0.25 });
      this.smoke.emit(p);
    }
    this.smoke.update(dt, 0.5, 0.2);
  }

  /** The capsule the crosshair is on, within reach, if any. */
  aimed(eye: THREE.Vector3, fwd: THREE.Vector3, pos: { x: number; z: number }): CapsuleSite | null {
    let best: CapsuleSite | null = null;
    let score = 0.8;
    for (const c of this.near) {
      if (Math.hypot(c.x - pos.x, c.z - pos.z) > CAPSULES.REACH) continue;
      const s = this.a
        .set(c.x - eye.x, c.y + 1.3 - eye.y, c.z - eye.z)
        .normalize()
        .dot(fwd);
      if (s > score) [best, score] = [c, s];
    }
    return best;
  }

  /** Capsules for the compass: the nearer ones that still hold their black box. */
  marks(at: { x: number; z: number }): CapsuleSite[] {
    return this.near.filter((c) => !this.state(c.id).pick && Math.hypot(c.x - at.x, c.z - at.z) < COMPASS);
  }
  private wire(v: View, link: number | undefined) {
    const same = v.floors === this.machines.floors && v.revision === this.machines.siteRevision;
    if (link === v.link && (link === undefined || (v.cable && same))) return;
    v.revision = this.machines.siteRevision;
    v.floors = this.machines.floors;
    v.link = link;
    if (v.cable) {
      this.group.remove(v.cable);
      v.cable.geometry.dispose();
      v.cable = null;
    }
    if (link === undefined || !this.machines.port(link, this.b)) return;
    v.root.updateMatrixWorld();
    v.root.localToWorld(this.a.copy(FRONTIER_ANCHORS.capsuleSocket));
    v.cable = new THREE.Mesh(
      hangCable(this.a, this.b, 0.035, this.ground, v.floors, this.machines.sites).geometry,
      cableMat,
    );
    this.group.add(v.cable);
  }
  private add(site: CapsuleSite) {
    const root = new THREE.Group();
    root.position.set(site.x, site.y, site.z);
    root.rotation.y = site.yaw;
    const paint = machineMaterial(28);
    const body = new THREE.Mesh(machineGeometry("capsule_body"), paint);
    const hatch = new THREE.Mesh(machineGeometry("capsule_hatch"), paint);
    hatch.position.copy(FRONTIER_ANCHORS.capsuleHatch);
    body.castShadow = body.receiveShadow = hatch.castShadow = true;
    const lamp = new THREE.MeshStandardMaterial({ color: "#111", emissive: AMBER, roughness: 0.3 });
    const beacon = new THREE.Mesh(machineGeometry("capsule_beacon"), lamp);
    const glow = { map: haloTexture(), transparent: true, depthWrite: false, toneMapped: false };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...glow, blending: THREE.AdditiveBlending }));
    halo.position.copy(FRONTIER_ANCHORS.capsuleBeacon);
    halo.scale.setScalar(2.4);
    const beamMat = new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0, depthWrite: false });
    beamMat.blending = THREE.AdditiveBlending;
    beamMat.toneMapped = false;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.visible = false;
    root.add(body, hatch, beacon, halo, beam);
    this.group.add(root);
    this.colliders.add(
      { x: site.x, z: site.z, radius: 1.7, bottom: site.y - 1, top: site.y + 2.3 },
      `capsule:${site.id}`,
    );
    this.shown.set(site.id, { site, root, hatch, lamp, halo, beam, cable: null, angle: 0, smokeIn: 0 });
  }
  private drop(id: number) {
    const v = this.shown.get(id);
    if (!v) return;
    this.wire(v, undefined);
    this.group.remove(v.root);
    this.colliders.removeOwner(`capsule:${id}`);
    for (const m of [v.lamp, v.halo.material, v.beam.material]) m.dispose();
    this.shown.delete(id);
  }
}
