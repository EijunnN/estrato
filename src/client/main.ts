import { NET } from "../shared/constants";
import { roomSeed, sanitizeRoom } from "../shared/math";
import { Audio } from "./audio/Audio";
import { Game } from "./Game";
import { NetClient } from "./net/NetClient";
import { QUALITY, detectQuality, type QualityLevel } from "./render/Quality";
import { loadSettings, saveSettings } from "./settings";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const settings = loadSettings();

// ---------------------------------------------------------------- world behind the menu
const room = sanitizeRoom(params.get("room") ?? localStorage.getItem("estrato.room") ?? "default");
const level: QualityLevel = (params.get("quality") as QualityLevel) || settings.quality || detectQuality();
const q = { ...QUALITY[level] };
// Dev overrides, e.g. ?pr=1&bloom=0&shadow=1024&grass=4
if (params.has("pr")) q.maxPixelRatio = Number(params.get("pr"));
if (params.has("bloom")) q.bloom = params.get("bloom") === "1";
if (params.has("aa")) q.antialias = params.get("aa") === "1";
if (params.has("shadow")) q.shadowMapSize = Number(params.get("shadow"));
if (params.has("grass")) q.grassDensity = Number(params.get("grass"));

const audio = new Audio();
const game = new Game($<HTMLCanvasElement>("game"), q, audio, settings);
(window as unknown as { __game: Game }).__game = game;

// Build after first paint so the menu shows instantly.
requestAnimationFrame(() =>
  setTimeout(() => {
    game.loadWorld(roomSeed(room));
    game.start();
    document.body.classList.add("world-ready");
    if (params.has("autoplay")) play();
  }, 30),
);

// ---------------------------------------------------------------- navigation
const navItems = [...document.querySelectorAll<HTMLButtonElement>(".nav-item")];
const panels = [...document.querySelectorAll<HTMLElement>(".panel")];
for (const btn of navItems) {
  btn.addEventListener("click", () => {
    navItems.forEach((b) => b.classList.toggle("active", b === btn));
    panels.forEach((p) => (p.hidden = p.dataset.panel !== btn.dataset.panel));
  });
}

// ---------------------------------------------------------------- play panel
const nameEl = $<HTMLInputElement>("m-name");
const roomEl = $<HTMLInputElement>("m-room");
const playBtn = $<HTMLButtonElement>("m-play");
const errorEl = $("m-error");
nameEl.value = settings.name;
roomEl.value = room;

const HUES = [24, 8, 45, 95, 160, 195, 220, 265, 300, 340];
const swatches = $("m-swatches");
const renderSwatches = () => {
  swatches.innerHTML = HUES.map(
    (h) => `<button class="swatch${h === settings.hue ? " on" : ""}" data-h="${h}" style="--c:hsl(${h} 80% 48%)" aria-label="Color ${h}"></button>`,
  ).join("");
};
renderSwatches();
swatches.addEventListener("click", (e) => {
  const h = (e.target as HTMLElement).dataset.h;
  if (!h) return;
  settings.hue = Number(h);
  saveSettings(settings);
  renderSwatches();
});
nameEl.addEventListener("change", () => {
  settings.name = nameEl.value.trim().slice(0, 20);
  saveSettings(settings);
});
$("m-room-random").addEventListener("click", () => {
  const words = ["basalto", "cobalto", "ambar", "cuarzo", "nebula", "zafiro", "magma", "ion", "orbita", "aurora"];
  roomEl.value = `${words[Math.floor(Math.random() * words.length)]}-${Math.floor(Math.random() * 900 + 100)}`;
  updateRoomHint();
});
const inviteUrl = () => `${location.origin}/?room=${encodeURIComponent(sanitizeRoom(roomEl.value))}`;
$("m-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(inviteUrl());
    $("m-copy").textContent = "¡Copiado!";
    setTimeout(() => ($("m-copy").textContent = "Copiar enlace"), 1500);
  } catch {
    errorEl.textContent = inviteUrl();
  }
});
const updateRoomHint = () => {
  const r = sanitizeRoom(roomEl.value);
  $("m-room-hint").textContent =
    r === room ? "Cada sala es un mundo distinto. Comparte su enlace para jugar en cooperativo." : `Al entrar se generará el mundo de «${r}».`;
  refreshStatus();
};
roomEl.addEventListener("input", updateRoomHint);

// ---------------------------------------------------------------- server status
let statusTimer = 0;
async function refreshStatus() {
  clearTimeout(statusTimer);
  const dot = $("srv-dot");
  const text = $("srv-text");
  try {
    const list = (await (await fetch("/api/rooms")).json()) as Array<{ room: string; players: number }>;
    const r = sanitizeRoom(roomEl.value);
    const here = list.find((x) => x.room === r)?.players ?? 0;
    const total = list.reduce((a, x) => a + x.players, 0);
    dot.className = "dot ok";
    text.textContent = `En línea · ${here}/${NET.MAX_PLAYERS_PER_ROOM} en #${r} · ${total} jugando`;
  } catch {
    dot.className = "dot err";
    text.textContent = "Servidor no disponible";
  }
  statusTimer = window.setTimeout(refreshStatus, 5000);
}
refreshStatus();

// ---------------------------------------------------------------- settings panel
const seg = $("s-quality");
const setSeg = (v: string) => seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
setSeg(level);
seg.addEventListener("click", (e) => {
  const v = (e.target as HTMLElement).dataset.v as QualityLevel | undefined;
  if (!v) return;
  settings.quality = v;
  saveSettings(settings);
  setSeg(v);
  $("s-quality-hint").textContent = v === level ? "Se aplica al volver a cargar." : "Recarga la página para aplicarla.";
});
const bindRange = (id: string, key: "sensitivity" | "fov" | "volume", fmt: (v: number) => string) => {
  const el = $<HTMLInputElement>(id);
  const out = $(`${id}-v`);
  const paint = () => {
    const p = ((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100;
    el.style.setProperty("--p", `${p}%`);
    out.textContent = fmt(Number(el.value));
  };
  el.value = String(settings[key]);
  paint();
  el.addEventListener("input", () => {
    settings[key] = Number(el.value);
    paint();
    saveSettings(settings);
    game.applySettings(settings);
  });
};
bindRange("s-sens", "sensitivity", (v) => `${v.toFixed(2)}×`);
bindRange("s-fov", "fov", (v) => `${v}°`);
bindRange("s-vol", "volume", (v) => `${Math.round(v * 100)}%`);
const inv = $<HTMLInputElement>("s-invert");
inv.checked = settings.invertY;
inv.addEventListener("change", () => {
  settings.invertY = inv.checked;
  saveSettings(settings);
  game.applySettings(settings);
});

// ---------------------------------------------------------------- join
async function play() {
  if (playBtn.disabled) return;
  const target = sanitizeRoom(roomEl.value);
  settings.name = nameEl.value.trim().slice(0, 20) || settings.name || "Pionero";
  saveSettings(settings);
  localStorage.setItem("estrato.room", target);
  if (target !== room) {
    // A different room is a different world: reload into it.
    location.href = `/?room=${encodeURIComponent(target)}&autoplay`;
    return;
  }
  if (!game.world) return; // still generating; autoplay will retry
  playBtn.disabled = true;
  errorEl.textContent = "";
  $("loading").hidden = false;
  $("loading-text").textContent = "Conectando…";
  audio.init();
  game.applySettings(settings);
  const net = new NetClient();
  try {
    const welcome = await net.connect(target, settings.name, settings.hue);
    history.replaceState(null, "", `?room=${encodeURIComponent(target)}`);
    game.join(net, welcome, settings.name, settings.hue);
    $("menu").hidden = true;
    $("loading").hidden = true;
    document.body.classList.remove("in-menu");
    game.input.requestLock();
    clearTimeout(statusTimer);
  } catch (e) {
    $("loading").hidden = true;
    errorEl.textContent = e instanceof Error ? e.message : String(e);
    playBtn.disabled = false;
  }
}
playBtn.addEventListener("click", play);
window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !$("menu").hidden && document.activeElement?.tagName !== "BUTTON") play();
});
