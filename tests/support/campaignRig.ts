import { nexusSink, roomCampaign } from "../../src/server/campaign/roomCampaign";
import type { BuildSystem } from "../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../src/server/state/players";
import { TechSystem } from "../../src/server/tech/TechSystem";
import type { ServerMsg } from "../../src/shared/net/protocol";
import { emptyGear } from "../../src/shared/net/survivalMsgs";
import { buildRig } from "./buildRig";

/**
 * A room's research and campaign over a build rig whose nexuses feed both (as Room wires them); `p` is a joined
 * player at the origin and `run` ticks everything for some seconds.
 */
export function campaignRig(inventory: ServerPlayer["inventory"] = {}) {
  const heard: ServerMsg[] = [];
  const deps = {
    send: (_: ServerPlayer, m: ServerMsg) => heard.push(m),
    broadcast: (m: ServerMsg) => heard.push(m),
    syncInventory: () => {},
  };
  const tech = new TechSystem(deps);
  const players = new Map<number, ServerPlayer>();
  let build: BuildSystem | null = null;
  const campaign = roomCampaign(deps, tech, () => build!, players);
  const rig = buildRig(
    inventory,
    nexusSink(tech, campaign, () => build!.machines.industry),
  );
  build = rig.build;
  Object.assign(rig.p, { joined: true, gear: emptyGear() });
  players.set(rig.p.info.id, rig.p);
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) {
      rig.build.tick(0.1);
      tech.tick(0.1);
      campaign.tick(0.1);
    }
  };
  return { ...rig, tech, campaign, heard, players, run };
}
