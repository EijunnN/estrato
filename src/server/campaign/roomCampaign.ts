import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import type { TechSystem } from "../tech/TechSystem";
import { CampaignSystem } from "./CampaignSystem";

type Research = NonNullable<BuildDeps["research"]>;

/**
 * What every nexus feeds: the active research first, then the phase cargo, by hand or through its two belt mouths
 * (server/belts/beltIo.ts asks `needs` and hands over with `deliver`).
 */
export function nexusSink(
  tech: TechSystem,
  campaign: CampaignSystem,
  ledger?: () => BuildSystem["machines"]["industry"],
): Research {
  return {
    produced: (item) => {
      if (item === "warp_engine") campaign.record("warp");
    },
    conduitDelivered: () => campaign.record("grav_logistics"),
    needs: (item: ItemId) => tech.needs(item) + campaign.needs(item) + (ledger?.().needs(item) ?? 0),
    deliver: (item: ItemId) => tech.deliver(item) || campaign.deliver(item) || !!ledger?.().deliver(item),
    contribute: (p: ServerPlayer, item: ItemId | null) => tech.contribute(p, item),
    get state() {
      return tech.state;
    },
  };
}

/** A room's campaign, reading the room's machines, belts, pipes, pieces, trains, players and research. */
export function roomCampaign(
  d: Pick<BuildDeps, "send" | "broadcast" | "syncInventory">,
  tech: TechSystem,
  build: () => BuildSystem,
  players: ReadonlyMap<number, ServerPlayer>,
): CampaignSystem {
  return new CampaignSystem({
    ...d,
    sandbox: () => tech.state.sandbox,
    pending: (s) => !s.completed && !tech.state.sandbox && build().machines.industry.requireProject(s.phase),
    grantExpansion: (id) => tech.grantExpansion(id),
    nexusNear(p, id) {
      const m = typeof id === "number" ? build().machines.all.get(id) : undefined;
      if (m?.type !== "nexus") return null;
      return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= MACHINES.nexus.radius + 4.5 ? m : null;
    },
    world: (flags) => {
      const b = build();
      return {
        machines: [...b.machines.all.values()],
        cables: b.machines.cables.values(),
        belts: b.belts.list(),
        pipes: b.pipes.list(),
        structures: b.structures.list(),
        trains: b.railway.trains.all.values(),
        players: [...players.values()].filter((p) => p.joined),
        tech: tech.state,
        flags,
      };
    },
  });
}
