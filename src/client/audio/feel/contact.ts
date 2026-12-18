import { WORLD } from "../../../shared/data/constants";
import { PlayerFlags } from "../../../shared/net/protocol";
import { overlap } from "../../player/collision";
import type { Session, SessionDeps } from "../../session/Session";
import type { CylinderCollider } from "../../world/physics/Colliders";
import { foot, surface } from "./materials";
export function contacts(d: SessionDeps, s: () => Pick<Session, "player" | "structures">) {
  const { scene, audio, remotes } = d;
  const nearby = new Set<CylinderCollider>();
  const onDeck = (p: { x: number; y: number; z: number }) => {
    for (const c of scene.colliders.query(p.x, p.z, 0.1, nearby))
      if (c.boarding && Math.abs(c.top - p.y) < 0.1 && overlap(c, p.x, p.z, 0.03)) return true;
    return false;
  };
  const distance = new WeakMap<object, number>();
  remotes.onTravel = (pos, flags, meters) => {
    if (
      !(flags & PlayerFlags.Grounded) ||
      flags & (PlayerFlags.Driving | PlayerFlags.Zipline) ||
      meters > 2 ||
      pos.distanceToSquared(s().player.pos) > 144
    )
      return;
    const total = (distance.get(pos) ?? 0) + meters;
    const stride = flags & PlayerFlags.Sprinting ? 2.5 : 1.75;
    distance.set(pos, total % stride);
    if (total >= stride)
      foot(
        audio,
        surface(scene.world, s().structures.all.values(), pos, onDeck(pos), WORLD.SEA_LEVEL - pos.y),
        0.65,
        "step",
        pos,
      );
  };
  return (k: number, event: "jump" | "land" | "step" = "step") => {
    const { player, structures } = s();
    foot(
      audio,
      surface(
        scene.world,
        structures.all.values(),
        player.pos,
        player.ride.on || onDeck(player.pos),
        WORLD.SEA_LEVEL - player.pos.y,
      ),
      k,
      event,
    );
  };
}

export function bindMetal(mining: Session["mining"], tools: Pick<Session, "machines" | "structures">) {
  mining.metal = (o, v, r) => {
    const hit = tools.structures.aim(o, v, r);
    return Math.min(
      hit ? Math.hypot(hit.x - o.x, hit.y - o.y, hit.z - o.z) : Infinity,
      tools.machines.aimHit(o, v, r)?.t ?? Infinity,
    );
  };
}
