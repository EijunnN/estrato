import { roomSeed, sanitizeRoom } from "../shared/util/math";
import { getOperatorToken } from "./app/identity";
import { rememberRoom, roomKey, stashJoin, takeInviteKey, takeJoin } from "./app/roomKeys";
import { loadSettings, saveSettings } from "./app/settings";
import { Audio } from "./audio/Audio";
import { auraControls } from "./aura/controls";
import { loadCharacter } from "./character/characterLibrary";
import { Game } from "./Game";
import { loadItems } from "./items/itemLibrary";
import { LocalWorlds } from "./local/LocalWorlds";
import { joinLocal } from "./local/playLocal";
import { indexedDb } from "./local/saveDb";
import { loadMachines } from "./machines/machineLibrary";
import { NetClient } from "./net/NetClient";
import { detectQuality, QUALITY, type QualityLevel, type QualitySettings } from "./render/Quality";
import { loadStructures } from "./structures/structureLibrary";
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
import { loadModels } from "./world/models/modelLibrary";

// An invite's password (#key=…) is kept for its room and wiped from the address bar before anything else.
takeInviteKey(location, (url) => history.replaceState(null, "", url));
const params = new URLSearchParams(location.search);
const settings = loadSettings();
auraControls(settings);
// A room on the server, or one kept on this device (`?local=`): either way its name is its world.
const startLocal = startMode(params) === "local";
const room = sanitizeRoom(
  startLocal
    ? (params.get("local") ?? localStorage.getItem("estrato.local") ?? "mi-mundo")
    : (params.get("room") ?? localStorage.getItem("estrato.room") ?? "default"),
);
const level = pickLevel();
const audio = new Audio();
for (const key of ["pointerdown", "keydown"])
  window.addEventListener(
    key,
    (event) => {
      if (event.isTrusted) audio.init();
    },
    { capture: true },
  );
window.addEventListener("pagehide", (event) => {
  if (!event.persisted) audio.dispose();
});
const game = new Game(byId("game", HTMLCanvasElement), qualityWithOverrides(level), audio, settings);
window.__game = game;

/** Trees & props would pop in otherwise (their failures are logged elsewhere); the suit is required. */
const loadAssets = () =>
  Promise.all([loadModels().catch(() => undefined), loadCharacter(), loadMachines(), loadItems(), loadStructures()]);

// ---------------------------------------------------------------- menu
bindMenuNav();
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
const worlds = new LocalWorlds(indexedDb());
const modes: LocalPanel = new LocalPanel(worlds, panel, startLocal ? "local" : "net", (mode) => {
  if (mode === "net") return void status.refresh();
  status.stop();
  byId("srv-dot").className = "dot ok";
  byId("srv-text").textContent = "Local · se guarda en este dispositivo";
  void loadAssets().catch(() => undefined); // ready to play even if the server goes away
});
bindSettingsPanel(settings, level, (s) => game.applySettings(s));
bindReportPanel(() => {
  const s = game.session;
  const p = s?.player.pos;
  return {
    player: settings.name || panel.name.value.trim() || "Anónimo",
    room: s?.room ?? panel.selectedRoom(),
    context: {
      ...(p ? { x: p.x, y: p.y, z: p.z } : {}),
      day: game.world?.day.time,
      quality: level,
      screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
      ua: navigator.userAgent,
      lang: navigator.language,
      url: location.pathname + location.search,
    },
  };
});
if (modes.mode === "net") status.refresh();
panel.playButton.addEventListener("click", play);
window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !byId("menu").hidden && document.activeElement?.tagName !== "BUTTON") play();
});

// Build the world after first paint so the menu shows instantly.
requestAnimationFrame(() =>
  setTimeout(() => {
    game.loadWorld(roomSeed(room));
    game.start();
    document.body.classList.add("world-ready");
    if (params.has("autoplay")) play();
  }, 30),
);

// ---------------------------------------------------------------- join

async function play() {
  if (panel.playButton.disabled) return;
  const target = panel.selectedRoom();
  const local = modes.mode === "local";
  const free = panel.sandbox.checked ? "&sandbox=1" : "";
  const home = `/?${local ? "local" : "room"}=${encodeURIComponent(target)}`;
  settings.name = panel.name.value.trim().slice(0, 20) || settings.name || "Pionero";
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
  if (!game.world) return; // still generating; autoplay retries once ready
  panel.playButton.disabled = true;
  panel.error.textContent = "";
  setLoading("Cargando el mundo…");
  try {
    await loadAssets();
    setLoading(local ? "Abriendo la sala local…" : "Conectando…");
    game.applySettings(settings);
    const mine = local ? await joinLocal(worlds, target, panel.sandbox.checked, settings.name, settings.hue) : null;
    const net = mine?.net ?? new NetClient();
    const pass = asked.pass || roomKey(target)?.pass;
    const access = { token: getOperatorToken(), private: asked.private, ...(pass ? { pass } : {}) };
    const welcome =
      mine?.welcome ?? (await net.connect(target, settings.name, settings.hue, panel.sandbox.checked, access));
    const kept = welcome.access;
    if (kept?.private || kept?.locked)
      rememberRoom({ room: target, ...(kept.locked && pass ? { pass } : {}), sandbox: welcome.tech.sandbox === true });
    history.replaceState(null, "", home);
    game.join(net, welcome, settings.name, settings.hue);
    game.pauseSync = bindPausePanel(settings, (s) => game.applySettings(s), {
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
    panel.error.textContent = e instanceof Error ? e.message : String(e);
    panel.playButton.disabled = false;
  } finally {
    setLoading(null);
  }
}

function setLoading(text: string | null) {
  byId("loading").hidden = text === null;
  if (text) byId("loading-text").textContent = text;
}

function pickLevel(): QualityLevel {
  const q = params.get("quality");
  if (q === "low" || q === "medium" || q === "high") return q;
  return settings.quality ?? detectQuality();
}

/** Dev overrides, e.g. ?pr=1&bloom=0&shadow=1024&grass=4 */
function qualityWithOverrides(l: QualityLevel): QualitySettings {
  const q = { ...QUALITY[l] };
  const num = (k: string) => (params.has(k) ? Number(params.get(k)) : null);
  q.maxPixelRatio = num("pr") ?? q.maxPixelRatio;
  q.shadowMapSize = num("shadow") ?? q.shadowMapSize;
  q.grassDensity = num("grass") ?? q.grassDensity;
  if (params.has("bloom")) q.bloom = params.get("bloom") === "1";
  if (params.has("aa")) q.antialias = params.get("aa") === "1";
  return q;
}
