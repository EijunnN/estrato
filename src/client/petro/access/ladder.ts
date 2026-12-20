import type { Input } from "../../core/Input";
import type { PlayerController } from "../../player/PlayerController";
import type { CylinderCollider } from "../../world/physics/Colliders";

export function climb(p: PlayerController, near: Iterable<CylinderCollider>, input: Input, dt: number) {
  const direction = Number(input.down("jump")) - Number(input.down("crouch"));
  if (!direction) return false;
  for (const c of near) {
    if (
      !c.ladder ||
      p.pos.y < c.bottom - 0.32 ||
      p.pos.y > c.top + 0.35 ||
      Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > c.radius
    )
      continue;
    if ((direction < 0 && p.pos.y <= c.bottom) || (direction > 0 && p.pos.y >= c.top)) continue;
    p.pos.y = Math.max(c.bottom, Math.min(c.top, p.pos.y + direction * 3.4 * dt));
    p.vel.set(0, 0, 0);
    p.grounded = p.ride.on = false;
    p.moveBlend = 0;
    return true;
  }
  return false;
}
