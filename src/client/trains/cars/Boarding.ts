import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import type { Input } from "../../core/Input";
import type { PlayerController } from "../../player/PlayerController";
import type { InteractPrompt } from "../../systems/Interaction";
import type { Trains } from "./Trains";

/** Seconds on board before E or SPACE lets the rider off (the E that boarded is not read again). */
const SETTLE = 0.4;
/** A rider steps off this far to the side of the track. */
const SIDE = 3.2;

const _feet = new THREE.Vector3();
const _ahead = new THREE.Vector3();

/**
 * Riding a train: E on a locomotive boards it, and every physics step puts the player in its cab (the camera follows
 * it, the mouse still looks around freely); E or SPACE gets off, standing on the ground beside the track (on the
 * other side if one is water, at the nearest station's platform if both are, as on a bridge).
 */
export class Boarding {
  private train: number | null = null;
  private age = 0;
  /** The locomotive's heading last step: the rider's view turns with it. */
  private heading = 0;

  constructor(
    private readonly trains: Trains,
    private readonly height: (x: number, z: number) => number,
    private readonly stations: () => Iterable<MachineState>,
  ) {}

  get riding(): boolean {
    return this.train !== null;
  }

  /** The prompt for a locomotive under the crosshair (E boards it). */
  offer(id: number | null, input: Input): InteractPrompt | null {
    if (id === null || this.riding) return null;
    if (input.pressed("interact")) {
      this.train = id;
      this.age = 0;
    }
    return { key: "E", label: t("fieldUi.trBoard") };
  }

  /** One fixed step: true while it carries the player (the controller's own physics stays off). */
  step(dt: number, p: PlayerController, input: Input): boolean {
    if (this.train === null) return false;
    this.age += dt;
    const here = this.trains.cab(this.train, _feet, _ahead);
    const leave = this.age > SETTLE && (input.pressedFixed("interact") || input.pressedFixed("jump"));
    if (!here || leave) return this.getOff(p, here);
    // Boarding faces the rider down the track; then the view turns with the cab (the mouse looks around from there).
    const heading = Math.atan2(-_ahead.x, -_ahead.z);
    if (this.age <= dt) p.yaw = heading;
    else p.yaw += Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.heading = heading;
    p.vel.set(0, 0, 0);
    p.pos.copy(_feet);
    return true;
  }

  /** Get off (also when the train is taken back or the player respawns). */
  stop() {
    this.train = null;
  }

  private getOff(p: PlayerController, here: boolean): false {
    this.train = null;
    if (!here) return false;
    const side = new THREE.Vector3(_ahead.z, 0, -_ahead.x).normalize();
    for (const s of [1, -1]) {
      const x = _feet.x + side.x * SIDE * s;
      const z = _feet.z + side.z * SIDE * s;
      if (this.height(x, z) > WORLD.SEA_LEVEL + 0.1) return this.put(p, x, z);
    }
    let best: MachineState | null = null;
    for (const m of this.stations())
      if (!best || Math.hypot(m.x - _feet.x, m.z - _feet.z) < Math.hypot(best.x - _feet.x, best.z - _feet.z)) best = m;
    if (!best) return this.put(p, _feet.x, _feet.z);
    // The platform runs along the station's +X side.
    const [c, s] = [Math.cos(best.rot), Math.sin(best.rot)];
    return this.put(p, best.x + 3.2 * c, best.z - 3.2 * s, best.y);
  }

  private put(p: PlayerController, x: number, z: number, y?: number): false {
    p.pos.set(x, Math.max(y ?? Number.NEGATIVE_INFINITY, this.height(x, z)) + 0.05, z);
    p.prevPos.copy(p.pos);
    p.vel.set(0, 0, 0);
    return false;
  }
}
