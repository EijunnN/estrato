import * as THREE from "three";
import { CORES, type CoreSite } from "../../shared/overclock/coreSites";
import type { WorldGen } from "../../shared/world/worldgen";
import type { NetClient } from "../net/NetClient";
import { loadModels } from "../world/models/modelLibrary";
import { coreTime, createCoreMaterial, haloTexture } from "./coreMaterial";

/** Crystals are drawn this far away (m); the compass shows them from COMPASS. */
const SHOW = 320;
const COMPASS = 260;
/** A scanner pulse (V) lights a column over every core in range for this long (s). */
const BEAM_LIFE = 10;

interface Crystal {
  site: CoreSite;
  root: THREE.Group;
  crystal: THREE.Mesh;
  rings: THREE.Mesh;
  halo: THREE.Sprite;
  beam: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  phase: number;
}

const beamGeo = new THREE.CylinderGeometry(0.32, 0.32, 70, 10, 1, true).translate(0, 35, 0);

/**
 * Stratic Cores floating in the world (overclock/coreSites.ts): violet crystals turning slowly inside gold rings, with
 * a halo that shows at night; a scanner pulse raises a beam of light over each one in range. Collected cores (the
 * welcome's, then `cores` events) are gone for good. `aimed` tells Interaction which one E would pick up.
 */
export class CoreCrystals {
  readonly group = new THREE.Group();
  readonly taken = new Set<number>();
  private readonly shown = new Map<number, Crystal>();
  private readonly material = createCoreMaterial();
  private geos: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;
  private near: CoreSite[] = [];
  private refreshIn = 0;
  private lastAge = Number.POSITIVE_INFINITY;
  private beamAge = BEAM_LIFE;
  private readonly to = new THREE.Vector3();
  private time = 0;

  constructor(
    private readonly world: WorldGen,
    private readonly net: NetClient,
    /** The V scanner (its age drops to 0 on a pulse). */
    private readonly scanner: { age: number },
    private readonly onCollected: (mine: boolean, id: number) => void,
    private readonly selfId: number,
  ) {
    net.on("cores", ({ taken, by }) => {
      this.collect(taken);
      this.onCollected(by === this.selfId, taken[0] ?? 0);
    });
    loadModels().then((lib) => {
      this.geos = [lib("overclock_core_crystal"), lib("overclock_core_rings")];
      for (const c of this.shown.values()) [c.crystal.geometry, c.rings.geometry] = this.geos;
    });
  }

  /** Cores someone picked up. */
  collect(ids: Iterable<number>) {
    for (const id of ids) {
      this.taken.add(id);
      this.drop(id);
    }
    this.near = this.near.filter((c) => !this.taken.has(c.id));
  }

  update(dt: number, at: { x: number; z: number }) {
    this.time += dt;
    const time = this.time;
    coreTime.value = time;
    this.refreshIn -= dt;
    if (this.refreshIn <= 0) {
      this.refreshIn = 0.5;
      this.near = this.world.cores.near(at.x, at.z, SHOW).filter((c) => !this.taken.has(c.id));
      const keep = new Set(this.near.map((c) => c.id));
      for (const id of this.shown.keys()) if (!keep.has(id)) this.drop(id);
      for (const c of this.near) if (!this.shown.has(c.id)) this.add(c);
    }
    if (this.scanner.age < this.lastAge) this.beamAge = 0; // a pulse
    this.lastAge = this.scanner.age;
    this.beamAge += dt;
    const beam = this.beamAge < BEAM_LIFE ? 0.5 * Math.min(1, this.beamAge * 2) * (1 - this.beamAge / BEAM_LIFE) : 0;
    for (const c of this.shown.values()) {
      c.root.position.y = c.site.y + Math.sin(time * 1.3 + c.phase) * 0.12;
      c.crystal.rotation.y = time * 0.55 + c.phase;
      c.rings.rotation.set(Math.sin(time * 0.7 + c.phase) * 0.25, -time * 0.9, 0);
      c.halo.material.opacity = 0.55 + 0.2 * Math.sin(time * 1.6 + c.phase);
      c.beam.material.opacity = beam;
      c.beam.visible = beam > 0.01;
    }
  }

  /** The core the crosshair is on, within reach, if any. */
  aimed(eye: THREE.Vector3, fwd: THREE.Vector3, pos: { x: number; z: number }): CoreSite | null {
    let best: CoreSite | null = null;
    let score = 0.86;
    for (const c of this.near) {
      if (Math.hypot(c.x - pos.x, c.z - pos.z) > CORES.REACH) continue;
      const s = this.to
        .set(c.x - eye.x, c.y - eye.y, c.z - eye.z)
        .normalize()
        .dot(fwd);
      if (s > score) [best, score] = [c, s];
    }
    return best;
  }

  pick(id: number) {
    this.net.send({ t: "core_pickup", id });
  }

  /** Cores for the compass (the nearer ones). */
  marks(at: { x: number; z: number }): CoreSite[] {
    return this.near.filter((c) => Math.hypot(c.x - at.x, c.z - at.z) < COMPASS);
  }

  private add(site: CoreSite) {
    const root = new THREE.Group();
    root.position.set(site.x, site.y, site.z);
    const crystal = new THREE.Mesh(this.geos?.[0], this.material);
    const rings = new THREE.Mesh(this.geos?.[1], this.material);
    crystal.castShadow = true;
    const glow = { map: haloTexture(), transparent: true, depthWrite: false, toneMapped: false };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...glow, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(3.2);
    const beamMat = new THREE.MeshBasicMaterial({ color: "#b07cff", transparent: true, opacity: 0, depthWrite: false });
    beamMat.blending = THREE.AdditiveBlending;
    beamMat.toneMapped = false;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.visible = false;
    root.add(crystal, rings, halo, beam);
    this.group.add(root);
    this.shown.set(site.id, { site, root, crystal, rings, halo, beam, phase: (site.id % 97) * 0.37 });
  }

  private drop(id: number) {
    const c = this.shown.get(id);
    if (!c) return;
    this.group.remove(c.root);
    c.halo.material.dispose();
    c.beam.material.dispose();
    this.shown.delete(id);
  }
}
