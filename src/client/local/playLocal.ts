import { NetClient } from "../net/NetClient";
import type { LocalWorlds } from "./LocalWorlds";

/**
 * Enter a room kept on this device: its host starts in this page and the usual client joins it over the in-memory
 * link. From then on it saves itself: every few seconds (the room's own autosave), when the tab is hidden or closed,
 * and on H (putting the tool away, the "Guardar" of the key guide); `save` does it on demand (the pause screen).
 */
export async function joinLocal(worlds: LocalWorlds, room: string, sandbox: boolean, name: string, hue: number) {
  const game = await worlds.open(room, sandbox);
  const net = new NetClient(game.host.dial);
  const welcome = await net.connect(room, name, hue, sandbox);
  let open = true;
  const quick = () => open && game.host.save();
  window.addEventListener("pagehide", quick);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && quick());
  window.addEventListener("keydown", (e) => e.code === "KeyH" && !e.repeat && quick());
  return {
    net,
    welcome,
    save: () => (open ? game.save() : Promise.resolve()),
    /** Leave the room: everything saved and on disk before this resolves. */
    async leave() {
      open = false;
      net.close();
      await game.close();
    },
  };
}
