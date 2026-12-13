import { MACHINES } from "../../../shared/data/machines";
import { gravityAt } from "../../../shared/gravity/fields";
import type { MachineState } from "../../../shared/net/protocol";
import type { Input } from "../../core/Input";
import type { Jetpack } from "../../player/Jetpack";
import type { PlayerController } from "../../player/PlayerController";
import { HOVERPACK } from "./Hoverpack";

/** A gravity lift's column: how wide (m), how tall over its pad (m), and how fast it carries a player (m/s). */
export const LIFT = { RADIUS: 1.35, HEIGHT: 48, SPEED: 8 } as const;
const SCAN = 0.1; // seconds between looks at the machines around
const toward = (v: number, target: number, step: number) => v + Math.min(step, Math.max(-step, target - v));

/** What the player's weight depends on where they stand: the field over them, a lift's column, a network in reach. */
export function surroundings(machines: Iterable<MachineState>, x: number, z: number) {
  let lift: MachineState | null = null;
  let linked = false;
  const fields: MachineState[] = [];
  for (const m of machines) {
    const d = Math.hypot(m.x - x, m.z - z);
    if (m.type === "gravity_field") fields.push(m);
    else if (m.type === "grav_lift" && m.working && d <= LIFT.RADIUS) lift = m;
    if (!linked && m.powered && MACHINES[m.type].maxLinks > 0 && d <= HOVERPACK.LINK) linked = true;
  }
  return { gravity: gravityAt(fields, x, z), lift, linked };
}

/**
 * What runs before the player's physics each fixed step (PlayerController.boost): gravity as the fields around make
 * it, a gravity lift's column (SPACE up, C down, hold still otherwise), the harness, and the J-4 as ever.
 */
export function flight(
  jetpack: Jetpack,
  machines: () => Iterable<MachineState>,
  ground: (x: number, z: number) => number,
  /** Gravity the world itself leaves there (anomalies). */
  wild: (x: number, z: number) => number = () => 1,
) {
  let wait = 0;
  let around = surroundings([], 0, 0);
  return (dt: number, p: PlayerController, input: Input) => {
    wait -= dt;
    if (wait <= 0) {
      wait = SCAN;
      around = surroundings(machines(), p.pos.x, p.pos.z);
    }
    p.gravity = Math.min(around.gravity, wild(p.pos.x, p.pos.z));
    const floor = ground(p.pos.x, p.pos.z);
    const lift = around.lift;
    if (lift && !p.grounded && p.pos.y <= (lift.y ?? floor) + LIFT.HEIGHT) {
      p.gravity = 0;
      const target = input.down("jump") ? LIFT.SPEED : input.down("crouch") ? -LIFT.SPEED : 0;
      p.vel.y = toward(p.vel.y, target, 40 * dt);
      return;
    }
    if (!jetpack.hover.step(dt, p, input, around.linked, floor)) jetpack.step(dt, p, input);
  };
}

/** The flight of a session's player: its machines, its ground and the anomalies of its world. */
export const flightIn = (
  jetpack: Jetpack,
  machines: { footprints(): Iterable<MachineState> },
  scene: {
    ground: { height(x: number, z: number): number };
    world: { anomalies: { gravity(x: number, z: number): number } };
  },
) =>
  flight(
    jetpack,
    () => machines.footprints(),
    (x, z) => scene.ground.height(x, z),
    (x, z) => scene.world.anomalies.gravity(x, z),
  );
