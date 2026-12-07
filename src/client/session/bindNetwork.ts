import { ITEMS, type ItemId } from "../../shared/data/items";
import type { Audio } from "../audio/Audio";
import type { RemotePlayers } from "../remote/RemotePlayers";
import type { HUD } from "../ui/hud/HUD";
import type { WorldScene } from "../world/WorldScene";
import type { Session } from "./Session";

interface NetDeps {
  session: Session;
  scene: WorldScene;
  remotes: RemotePlayers;
  hud: HUD;
  audio: Audio;
}

/** Route server events of a session into world, remote players, inventory and HUD. */
export function bindSessionNetwork({ session: s, scene, remotes, hud, audio }: NetDeps) {
  const net = s.net;
  net.on("join", ({ player }) => {
    remotes.add(player);
    hud.toast(`${player.name} se unió`, `hsl(${player.hue} 90% 60%)`);
  });
  net.on("leave", ({ id }) => {
    const r = remotes.get(id);
    if (r) hud.toast(`${r.info.name} salió`, "#888");
    remotes.remove(id);
  });
  net.on("snapshot", ({ time, entries }) => remotes.pushSnapshot(time, entries, s.self.id));
  net.on("node", ({ id, amount }) => scene.nodes.setAmount(id, amount));
  net.on("hit", ({ player, node, ok }) => {
    if (player !== s.self.id) s.mining.remoteHit(node, ok);
  });
  net.on("inv", ({ inventory }) => {
    for (const [k, v] of Object.entries(inventory) as [ItemId, number][]) {
      const gained = v - (s.inventory[k] ?? 0);
      if (gained <= 0) continue;
      hud.toast(`+${gained} ${ITEMS[k].name}`, ITEMS[k].color);
      audio.pickup();
    }
    s.inventory = inventory;
  });
  net.on("disconnected", ({ reason }) => hud.setStatus(`Desconectado: ${reason}. Recarga para volver.`));
}
