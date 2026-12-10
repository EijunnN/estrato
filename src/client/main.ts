import { roomSeed, sanitizeRoom } from "../shared/util/math";
import { getOperatorToken } from "./app/identity";
import { rememberRoom, roomKey, stashJoin, takeInviteKey, takeJoin } from "./app/roomKeys";
import { loadSettings, saveSettings } from "./app/settings";
import { Audio } from "./audio/Audio";
import { loadCharacter } from "./character/characterLibrary";
import { Game } from "./Game";
import { loadItems } from "./items/itemLibrary";
import { loadMachines } from "./machines/machineLibrary";
import { NetClient } from "./net/NetClient";
import { detectQuality, QUALITY, type QualityLevel, type QualitySettings } from "./render/Quality";
import { loadStructures } from "./structures/structureLibrary";
import { byId } from "./ui/dom";
import { bindHudToggle } from "./ui/hudToggle";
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
const room = sanitizeRoom(params.get("room") ?? localStorage.getItem("estrato.room") ?? "default");
const level = pickLevel();
const audio = new Audio();
const game = new Game(byId("game", HTMLCanvasElement), qualityWithOverrides(level), audio, settings);
window.__game = game;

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
const panel = new PlayPanel(settings, room, () => status.refresh());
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
status.refresh();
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
  settings.name = panel.name.value.trim().slice(0, 20) || settings.name || "Pionero";
  saveSettings(settings);
  localStorage.setItem("estrato.room", target);
  // Asked before a reload into this room (a password never goes in the URL), else what the panel says now.
  const asked = takeJoin(target) ?? panel.requested();
  if (target !== room) {
    stashJoin({ room: target, ...panel.requested() });
    // A different room is a different world: reload into it.
    location.href = `/?room=${encodeURIComponent(target)}${panel.sandbox.checked ? "&sandbox=1" : ""}&autoplay`;
    return;
  }
  if (!game.world) return; // still generating; autoplay retries once ready
  panel.playButton.disabled = true;
  panel.error.textContent = "";
  setLoading("Cargando el mundo…");
  try {
    // Trees & props would pop in otherwise (their failures are logged elsewhere); the suit is required.
    await Promise.all([
      loadModels().catch(() => undefined),
      loadCharacter(),
      loadMachines(),
      loadItems(),
      loadStructures(),
    ]);
    setLoading("Conectando…");
    audio.init();
    game.applySettings(settings);
    const net = new NetClient();
    const pass = asked.pass || roomKey(target)?.pass;
    const access = { token: getOperatorToken(), private: asked.private, ...(pass ? { pass } : {}) };
    const welcome = await net.connect(target, settings.name, settings.hue, panel.sandbox.checked, access);
    const kept = welcome.access;
    if (kept?.private || kept?.locked)
      rememberRoom({ room: target, ...(kept.locked && pass ? { pass } : {}), sandbox: welcome.tech.sandbox === true });
    history.replaceState(null, "", `?room=${encodeURIComponent(target)}`);
    game.join(net, welcome, settings.name, settings.hue);
    const free = panel.sandbox.checked ? "&sandbox=1" : "";
    game.pauseSync = bindPausePanel(settings, (s) => game.applySettings(s), {
      resume: () => game.input.requestLock(),
      leave: () => {
        net.close(); // the server saves the room when its last player goes
        location.href = `/?room=${encodeURIComponent(target)}${free}`;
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
