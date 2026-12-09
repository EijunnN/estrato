import type { ItemId } from "../../shared/data/items";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import type { TechSystem } from "../tech/TechSystem";
import { CampaignSystem } from "./CampaignSystem";

type Research = NonNullable<BuildDeps["research"]>;

/**
 * What every nexus feeds: the active research first, then the phase cargo, by hand or through its two belt mouths
 * (server/belts/beltIo.ts asks `needs` and hands over with `deliver`).
 */
export function nexusSink(tech: TechSystem, campaign: CampaignSystem): Research {
  return {
    needs: (item: ItemId) => tech.needs(item) + campaign.needs(item),
    deliver: (item: ItemId) => tech.deliver(item) || campaign.deliver(item),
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
    machine: (id) => build().machines.all.get(id),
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
