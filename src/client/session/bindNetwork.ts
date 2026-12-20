import { ITEMS, type ItemId } from "../../shared/data/items";
import { TECH_BY_ID, type TechId } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { Audio } from "../audio/Audio";
import { autoReconnect, awaitUpdate, dropKind } from "../net/reconnect";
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
  /** The player blacked out in the gas and woke up at the spawn. */
  revived: () => void;
  /** The room completed a technology (`by`: who delivered last; null: a belt). */
  unlocked: (tech: TechId, by: string | null) => void;
}

/** Route server events of a session into world, remote players, inventory and HUD. */
export function bindSessionNetwork({ session: s, scene, remotes, hud, audio, revived, unlocked }: NetDeps) {
  const net = s.net;
  net.on("join", ({ player }) => {
    remotes.add(player);
    hud.toast(t("prompts.joined", { name: player.name }), `hsl(${player.hue} 90% 60%)`);
  });
  net.on("leave", ({ id }) => {
    const r = remotes.get(id);
    if (r) hud.toast(t("prompts.left", { name: r.info.name }), "#888");
    remotes.remove(id);
    s.ghosts.remove(id);
  });
  net.on("snapshot", ({ time, entries }) => remotes.pushSnapshot(time, entries, s.self.id));
  net.on("node", ({ id, amount }) => scene.nodes.setAmount(id, amount));
  net.on("hit", ({ player, node, ok }) => {
    if (player === s.self.id) return;
    s.mining.remoteHit(node, ok);
    remotes.get(player)?.avatar.strike();
  });
  net.on("inv", ({ inventory }) => {
    for (const [k, v] of Object.entries(inventory) as [ItemId, number][]) {
      const gained = v - (s.inventory[k] ?? 0);
      if (gained <= 0) continue;
      hud.toast(`+${gained} ${ITEMS[k].name}`, ITEMS[k].color);
      if (ITEMS[k].kind === "machine") {
        audio.ui("done");
        s.menu.say(t("prompts.crafted", { name: ITEMS[k].name }));
      } else audio.pickup();
    }
    s.inventory = inventory;
  });
  net.on("gear", ({ gear }) => {
    const slot = (["face", "back", "hands"] as const).find((k) => gear[k] !== s.gear[k]) ?? "face";
    const on = !!gear[slot];
    s.gear = gear;
    s.jetpack.wear(gear.back);
    s.zipline.worn = !!gear.hands;
    if (!gear.hands) s.zipline.stop();
    audio.ui(on ? "done" : "close");
    s.menu.say(t(`prompts.${slot}${on ? "On" : "Off"}`));
  });
  net.on("day", ({ time }) => scene.day.set(time));
  net.on("health", ({ t: _, ...h }) => {
    s.health = h;
  });
  net.on("revive", ({ x, z }) => {
    s.zipline.stop();
    s.railway.ride.stop();
    s.player.spawn(x, z, s.player.yaw);
    revived();
    hud.toast(t("prompts.blackout"), "#ff8a50");
  });
  net.on("tech", ({ tech }) => {
    s.tech = tech;
  });
  net.on("techUnlocked", ({ tech, by }) => {
    for (const { view } of s.machines.placed.values()) view.scan?.complete();
    unlocked(tech, by);
    audio.ui("unlock");
    s.menu.say(t("prompts.techDone", { name: TECH_BY_ID[tech].name }), "#c9a6ff");
  });
  net.on("queue", ({ queue }) => {
    s.queue = queue;
  });
  net.on("machines", ({ list }) => s.machines.set(list));
  net.on("unmachine", ({ id }) => {
    const p = s.machines.placed.get(id);
    if (p) audio.gear("dismantle", { x: p.state.x, y: p.view.group.position.y + 1, z: p.state.z });
    s.machines.remove(id);
  });
  net.on("ghost", ({ player, ...g }) => {
    if (player !== s.self.id) s.ghosts.set(player, g);
  });
  net.on("mark", ({ player, x, y, z }) => {
    const who = player === s.self.id ? s.self : remotes.get(player)?.info;
    if (who) s.marks.show(who, x, y, z);
  });
  net.on("built", ({ ok, reason }) => {
    if (ok) audio.gear("build");
    else audio.ui("error");
    if (!ok) hud.toast(reason ?? t("prompts.failBuild"), "#ff6a50");
  });
  net.on("drones", ({ list }) => s.drones.set(list));
  net.on("undrone", ({ ids }) => s.drones.land(ids));
  net.on("cables", ({ list }) => s.machines.setCables(list));
  net.on("uncable", ({ ids }) => s.machines.removeCables(ids));
  net.on("wired", ({ ok, reason, end }) => {
    if (ok) audio.gear("link");
    else audio.ui("error");
    if (ok) s.wire.connected(end);
    else hud.toast(reason ?? t("prompts.failWire"), "#ff6a50");
  });
  net.on("belts", ({ list }) => {
    for (const belt of list) {
      const sorter = s.machines.placed.get(belt.from)?.view.sorter;
      const previous = sorter && s.belts.laid.get(belt.id)?.state;
      if (previous) sorter.dispatch(previous.items, belt.items);
    }
    s.belts.set(list);
  });
  net.on("unbelt", ({ ids }) => s.belts.remove(ids));
  net.on("belted", ({ ok, reason, end }) => {
    if (ok) audio.gear("link");
    else audio.ui("error");
    if (ok) s.laying.laid(end);
    else hud.toast(reason ?? t("prompts.failBelt"), "#ff6a50");
  });
  net.on("pipes", ({ list }) => s.pipes.set(list));
  net.on("unpipe", ({ ids }) => s.pipes.remove(ids));
  net.on("piped", ({ ok, reason, end }) => {
    if (ok) audio.gear("link");
    else audio.ui("error");
    if (ok) s.piping.piped(end);
    else hud.toast(reason ?? t("prompts.failPipe"), "#ff6a50");
  });
  s.railway.bind(net, audio, (text, color) => hud.toast(text, color));
  net.on("structures", ({ list }) => {
    for (const st of list) audio.gear("build", { x: st.x, y: st.y + 1, z: st.z });
    s.structures.set(list);
  });
  net.on("unstructure", ({ id }) => {
    const st = s.structures.all.get(id);
    if (st) audio.gear("dismantle", { x: st.x, y: st.y + 1, z: st.z });
    s.structures.remove(id);
  });
  net.on("structured", ({ ok, reason }) => {
    if (!ok) audio.ui("error");
    if (!ok) hud.toast(reason ?? t("prompts.failBuild"), "#ff6a50");
  });
  net.on("chopped", ({ tree, player, hits, felled }) => {
    s.mining.treeHits.set(tree, hits);
    if (player !== s.self.id) remotes.get(player)?.avatar.strike();
    if (!felled) {
      if (player !== s.self.id) s.mining.remoteChop(tree);
      return;
    }
    s.mining.treeHits.delete(tree);
    const from = player === s.self.id ? s.player.pos : remotes.get(player)?.avatar.root.position;
    s.felling.fell(tree, from?.x ?? 0, from?.z ?? 0);
  });
  // Dropped without leaving (a restart, a proxy, the network): free the mouse and rejoin once the server answers.
  let updating = false;
  net.on("deploy", ({ stage, message }) => {
    updating ||= stage === "now";
    hud.toast(message, "#ffb547");
  });
  net.on("disconnected", ({ reason, code }) => {
    document.exitPointerLock?.();
    const kind = dropKind(code, updating);
    if (kind === "replaced") return hud.setStatus(t("prompts.replaced"));
    const show = (text: string, now: () => void) => hud.setStatus(text, { label: t("prompts.reconnect"), run: now });
    // A deploy is not a drop: wait for the new server and come back with the new game.
    if (kind === "update") awaitUpdate(s.room, net.boot, { show });
    else autoReconnect(s.room, t("prompts.disconnected", { reason }), { show });
  });
}
