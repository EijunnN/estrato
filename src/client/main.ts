import { t } from "../shared/i18n/t";
import { roomSeed, sanitizeRoom } from "../shared/util/math";
import { getOperatorToken } from "./app/identity";
import { rememberRoom, roomKey, stashJoin, takeInviteKey, takeJoin } from "./app/roomKeys";
import { loadSettings, saveSettings } from "./app/settings";
import { auraControls } from "./aura/controls";
import { mark } from "./i18n/dom";
import { startLanguage } from "./i18n/language";
import { NetClient } from "./net/NetClient";
import { canPrefetch, once } from "./startup/assets";
import { localJoin, localPanel, localWorlds } from "./startup/local";
import { menuAudio, pickLevel, qualityWithOverrides } from "./startup/options";
import { progress, setLoading } from "./startup/progress";
import { byId } from "./ui/dom";
import { bindHudToggle } from "./ui/hudToggle";
import { LocalPanel, startMode } from "./ui/menu/localPanel";
import { bindMenuNav } from "./ui/menu/nav";
import { bindPausePanel } from "./ui/menu/pausePanel";
import { PlayPanel } from "./ui/menu/playPanel";
import { bindReportPanel } from "./ui/menu/reportPanel";
import { SavedRooms } from "./ui/menu/savedRooms";
import { ServerStatus } from "./ui/menu/serverStatus";
import { bindSettingsPanel } from "./ui/menu/settingsPanel";

// An invite's password (#key=…) is kept for its room and wiped from the address bar before anything else.
takeInviteKey(location, (url) => history.replaceState(null, "", url));
const params = new URLSearchParams(location.search);
const settings = loadSettings();
startLanguage(settings);
auraControls(settings);
// A room on the server, or one kept on this device (`?local=`): either way its name is its world.
const startLocal = startMode(params) === "local";
const room = sanitizeRoom(
  startLocal
    ? (params.get("local") ?? localStorage.getItem("estrato.local") ?? "mi-mundo")
    : (params.get("room") ?? localStorage.getItem("estrato.room") ?? "default"),
);
const level = pickLevel(params, settings.quality);
const audio = menuAudio();
const runtime = once(() => import("./startup/runtime"));
const ready = once(async () => {
  await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  const engine = await runtime();
  return engine.start(qualityWithOverrides(params, level), audio, settings, roomSeed(room));
});
// ---------------------------------------------------------------- menu
bindMenuNav(play);
bindHudToggle(params);
const saved = new SavedRooms(
  (r, sandbox) => panel.pick(r, sandbox),
  () => panel.selectedRoom(),
);
const status = new ServerStatus(
  () => panel.selectedRoom(),
  (rows) => {
    saved.show(rows);
    panel.setListed(rows.map((r) => r.room));
  },
);
const panel = new PlayPanel(settings, room, () => modes?.mode !== "local" && status.refresh());

const modes: LocalPanel = new LocalPanel(localPanel, panel, startLocal ? "local" : "net", (mode) => {
  if (mode === "net") return void status.refresh();
  status.stop();
  byId("srv-dot").className = "dot ok";
  mark(byId("srv-text"), "lobbyMore.localStatus");
  void ready()
    .then(() => runtime())
    .then((m) => m.assets(true))
    .catch(() => undefined); // ready to play even if the server goes away
});
bindSettingsPanel(settings, level, (s) => window.__game?.applySettings(s));
bindReportPanel(() => {
  const s = window.__game?.session;
  const p = s?.player.pos;
  return {
    player: settings.name || panel.name.value.trim() || t("lobbyMore.anon"),
    room: s?.room ?? panel.selectedRoom(),
    context: {
      ...(p ? { x: p.x, y: p.y, z: p.z } : {}),
      day: window.__game?.world?.day.time,
      quality: level,
      screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
      ua: navigator.userAgent,
      lang: navigator.language,
      url: location.pathname + location.search,
    },
  };
});
panel.playButton.addEventListener("click", play);
performance.mark("estrato:menu");
void ready()
  .then(() => {
    if (modes.mode === "net" && canPrefetch())
      void runtime()
        .then((m) => m.assets(false))
        .catch(() => undefined);
  })
  .catch((error) => {
    panel.error.textContent = String(error);
  });
if (params.has("autoplay")) void play();

// ---------------------------------------------------------------- join

async function play() {
  if (panel.playButton.disabled) return;
  const target = panel.selectedRoom();
  const local = modes.mode === "local";
  const free = panel.sandbox.checked ? "&sandbox=1" : "";
  const home = `/?${local ? "local" : "room"}=${encodeURIComponent(target)}`;
  settings.name = panel.name.value.trim().slice(0, 20) || settings.name || t("lobby.namePh");
  saveSettings(settings);
  localStorage.setItem(local ? "estrato.local" : "estrato.room", target);
  // Asked before a reload into this room (a password never goes in the URL), else what the panel says now.
  const asked = takeJoin(target) ?? panel.requested();
  if (target !== room) {
    if (!local) stashJoin({ room: target, ...panel.requested() });
    // A different room is a different world: reload into it.
    location.href = `${home}${free}&autoplay`;
    return;
  }
  performance.mark("estrato:play");
  panel.playButton.disabled = true;
  panel.error.textContent = "";
  setLoading("lobbyMore.loadAssets");
  let connection: NetClient | undefined;
  try {
    const engine = await runtime();
    const [game] = await Promise.all([ready(), engine.assets(local || panel.sandbox.checked, progress)]);
    setLoading(local ? "lobbyMore.loadLocal" : "lobbyMore.loadNet");
    game.applySettings(settings);
    const mine = local
      ? await (await localJoin()).joinLocal(
          await localWorlds(),
          target,
          panel.sandbox.checked,
          settings.name,
          settings.hue,
        )
      : null;
    const net = mine?.net ?? new NetClient();
    connection = net;
    const gate = new engine.RoomGate(() => {
      net.close();
      net.emit("disconnected", { reason: t("room.lost"), code: 1011 });
    });
    if (!mine) net.afterWelcome = gate.accept;
    const pass = asked.pass || roomKey(target)?.pass;
    const access = { token: getOperatorToken(), private: asked.private, ...(pass ? { pass } : {}) };
    const welcome =
      mine?.welcome ?? (await net.connect(target, settings.name, settings.hue, panel.sandbox.checked, access));
    if (!engine.complete() && engine.advanced(welcome)) {
      setLoading("lobbyMore.loadAssets");
      await engine.assets(true, progress);
    }
    performance.mark("estrato:models");
    if (net.closed) throw Error(t("room.lost"));
    const kept = welcome.access;
    if (kept?.private || kept?.locked)
      rememberRoom({ room: target, ...(kept.locked && pass ? { pass } : {}), sandbox: welcome.tech.sandbox === true });
    history.replaceState(null, "", home);
    game.join(net, welcome, settings.name, settings.hue);
    gate.open();
    performance.mark("estrato:joined");
    performance.measure("estrato:play-to-join", "estrato:play", "estrato:joined");
    engine.firstFrame();
    void engine.background();
    game.pauseSync = bindPausePanel(settings, (s) => window.__game?.applySettings(s), {
      resume: () => game.input.requestLock(),
      ...(mine ? { save: mine.save } : {}),
      leave: async () => {
        // The server saves the room when its last player goes; a local one is on disk before the page changes.
        if (mine) await mine.leave().catch(() => undefined);
        else net.close();
        location.href = `${home}${free}`;
      },
    });
    byId("menu").hidden = true;
    document.body.classList.remove("in-menu");
    game.input.requestLock();
    status.stop();
  } catch (e) {
    connection?.close();
    panel.error.textContent = e instanceof Error ? e.message : String(e);
    panel.playButton.disabled = false;
  } finally {
    setLoading(null);
  }
}
