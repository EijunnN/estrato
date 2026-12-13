import * as T from "three";
import type { CampaignState } from "../../shared/campaign/phases";
import { black, flare, gold, Hull, ice, ochre, steel, white } from "../campaign/finale/model";

/** How far the transit yard has grown: 0 none, 1 scaffolds and navigation mast (phase 7 under way), 2 the ship docked. */
export const transitStage = (c: Pick<CampaignState, "phase" | "completed">) =>
  c.phase < 7 ? 0 : c.completed || c.phase > 7 ? 2 : 1;

const VIOLET = new T.Color(2.6, 1.2, 5);
/** Where the yard hangs from the station's spine (its long axis is Y). */
const Y0 = 84;

/** Two docking rails with gantries between them, a spine that ties them to the station and a navigation mast. */
function scaffold() {
  const b = new Hull();
  b.tube(steel, 68, 2.2, 34);
  for (const s of [-1, 1]) {
    b.box(steel, s * 17, Y0 + 34, 0, 2.4, 76, 2.4);
    b.box(ochre, s * 17, Y0 + 34, 1.6, 0.8, 70, 0.6);
    for (let i = 0; i < 5; i++) b.box(i % 2 ? gold : ice, s * 18.6, Y0 + 4 + i * 15, 2, 1.2, 1.2, 1.2);
    b.box(white, s * 26, Y0 + 12, 0, 16, 9, 7);
    b.box(black, s * 26, Y0 + 12, 3.8, 12, 5, 0.6);
  }
  for (let i = 0; i < 4; i++) {
    b.box(steel, 0, Y0 + i * 22, -3, 36, 1.6, 1.6);
    b.box(white, 0, Y0 + i * 22, -1.6, 7, 4, 2.4);
  }
  // Navigation: a mast with three dishes that look where the ship will go.
  b.box(steel, -30, Y0 + 52, 0, 1.4, 34, 1.4);
  for (let i = 0; i < 3; i++) b.add(new T.ConeGeometry(4.2 - i, 2.6, 16, 1, true), white, -30, Y0 + 44 + i * 10, 2);
  b.box(VIOLET, -30, Y0 + 70, 0, 1.6, 1.6, 1.6);
  return b.mesh();
}

/** The surface-to-orbit transit ship in its cradle: a long hull, a habitat ring and the warp drive's four rings. */
function ship() {
  const b = new Hull();
  b.tube(white, Y0 + 36, 5.2, 44, 6.4);
  b.tube(black, Y0 + 60, 3.2, 6, 5.2);
  b.tube(ice, Y0 + 64, 1.4, 2.4, 3.2);
  b.tube(steel, Y0 + 12, 6.4, 6, 7.6);
  b.tube(ochre, Y0 + 8, 7.6, 2.4);
  for (let i = 0; i < 4; i++) {
    const ring = new T.TorusGeometry(9.5 - i * 0.5, 0.7, 6, 40).rotateX(Math.PI / 2);
    b.add(ring, i % 2 ? VIOLET : steel, 0, Y0 + 16 + i * 5);
  }
  for (const s of [-1, 1]) {
    b.box(white, s * 8.4, Y0 + 40, 0, 6, 16, 3);
    b.box(0x214473, s * 8.4, Y0 + 40, 1.7, 5, 14, 0.4);
    b.box(black, s * 4.2, Y0 + 50, 3.4, 1.2, 10, 1.2);
  }
  b.tube(VIOLET, Y0 + 3.2, 4.2, 1.6, 5.4);
  return b.mesh();
}

/**
 * The station's last wing: the yard where Orbital Control assembles the ship that will take the crew off the planet.
 * Its scaffolds go up when phase 7 begins; the ship sits in them, drive glowing, once the transit cargo is delivered.
 */
export class TransitYard {
  readonly root = new T.Group();
  private readonly frame = scaffold();
  private readonly ship = ship();
  private readonly drive = flare(VIOLET);
  private readonly beacon = flare(ice);

  constructor() {
    this.drive.position.set(0, Y0 + 1, 3);
    this.beacon.position.set(-30, Y0 + 71, 3);
    this.root.add(this.frame, this.ship, this.drive, this.beacon);
  }

  update(time: number, stage: number) {
    this.root.visible = stage > 0;
    this.ship.visible = this.drive.visible = stage > 1;
    const blink = Math.max(0, Math.sin(time * 2.2)) ** 10;
    this.beacon.scale.setScalar(14 + 30 * blink);
    this.drive.scale.setScalar(46 + 8 * Math.sin(time * 1.7));
    this.drive.material.uniforms.power!.value = 0.9 + 0.3 * Math.sin(time * 5);
  }
}
