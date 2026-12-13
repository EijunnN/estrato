import type { LocalWorlds } from "../../local/LocalWorlds";
import { byId } from "../dom";
import type { PlayPanel } from "./playPanel";
import { ago, esc } from "./savedRooms";

export type PlayMode = "net" | "local";
const MODE_KEY = "estrato.mode";

/** Where the page starts: `?local=` and `?room=` decide, else wherever the player last played. */
export function startMode(params: URLSearchParams): PlayMode {
  if (params.has("local")) return "local";
  if (params.has("room")) return "net";
  return localStorage.getItem(MODE_KEY) === "local" ? "local" : "net";
}

const MARKUP = `<span class="label">Salas locales</span>
<ul class="saved-rooms local-rooms" id="l-saved"></ul>
<p class="hint" id="l-hint"></p>
<div class="actions">
  <button type="button" class="ghost" id="l-import">Importar partida (.json)</button>
  <input type="file" id="l-file" accept=".json,application/json" hidden />
</div>`;

/**
 * The Expedición panel's choice between "Multijugador (Servidor)" and "Local (Este dispositivo)", and in local mode
 * the rooms kept in this browser: phase or free mode, machines and date, a click to continue one, "Exportar" to a
 * .json file, "Eliminar" (asked twice) and "Importar partida". The Sala field names a new local room; no password,
 * no invite link, no server.
 */
export class LocalPanel {
  mode: PlayMode;
  private readonly panel = byId("panel-play");
  private readonly tabs = document.createElement("div");
  private readonly field = document.createElement("div");
  private readonly list: HTMLElement;
  private readonly hint: HTMLElement;
  private rooms: Awaited<ReturnType<LocalWorlds["list"]>> = [];
  /** What the last action said (kept until the next one), instead of the usual hint. */
  private note: { text: string; bad: boolean } | null = null;
  /** The room whose "Eliminar" was clicked once: the next click deletes it. */
  private doomed: string | null = null;

  constructor(
    private readonly worlds: LocalWorlds,
    private readonly play: PlayPanel,
    start: PlayMode,
    private readonly onMode: (mode: PlayMode) => void,
  ) {
    this.mode = start;
    this.tabs.className = "segmented mode-tabs";
    this.tabs.innerHTML =
      '<button type="button" data-mode="net">Multijugador (Servidor)</button><button type="button" data-mode="local">Local (Este dispositivo)</button>';
    this.panel.querySelector("header")?.after(this.tabs);
    this.field.className = "field local-only";
    this.field.innerHTML = MARKUP;
    byId("m-saved-field").after(this.field);
    this.list = byId("l-saved");
    this.hint = byId("l-hint");
    this.tabs.addEventListener("click", (e) => {
      const to = e.target instanceof HTMLElement ? e.target.dataset.mode : undefined;
      if (to === "net" || to === "local") this.setMode(to);
    });
    this.list.addEventListener("click", (e) => void this.clicked(e));
    const file = byId("l-file", HTMLInputElement);
    byId("l-import").addEventListener("click", () => file.click());
    file.addEventListener("change", () => void this.importFile(file));
    this.play.room.addEventListener("input", () => this.say(null));
    this.setMode(start);
  }

  setMode(mode: PlayMode) {
    this.mode = mode;
    localStorage.setItem(MODE_KEY, mode);
    this.panel.dataset.mode = mode;
    for (const b of this.tabs.querySelectorAll("button")) b.classList.toggle("on", b.dataset.mode === mode);
    this.onMode(mode);
    if (mode === "local") void this.refresh();
  }

  async refresh() {
    try {
      this.rooms = await this.worlds.list();
      this.render();
    } catch (e) {
      this.say(`Este navegador no deja guardar salas locales (${e instanceof Error ? e.message : e}).`, true);
    }
  }

  private say(text: string | null, bad = false) {
    this.note = text === null ? null : { text, bad };
    this.render();
  }

  private render() {
    const here = this.play.selectedRoom();
    const known = this.rooms.some((r) => r.room === here);
    this.hint.classList.toggle("bad", this.note?.bad === true);
    this.hint.textContent =
      this.note?.text ??
      (known
        ? `Continuarás «${here}» donde la dejaste. Se guarda sola en este dispositivo.`
        : `«${here}» será una sala local nueva: solo en este dispositivo, sin servidor ni contraseña.`);
    this.list.innerHTML = this.rooms
      .map((r) => {
        const what = r.sandbox ? "Modo libre" : r.completed ? "Campaña completada" : `Fase ${r.phase ?? 1}`;
        const machines = `${r.machines} máquina${r.machines === 1 ? "" : "s"}`;
        const when = new Date(r.savedAt).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
        const sure = this.doomed === r.room;
        return `<li data-room="${esc(r.room)}"${r.room === here ? ' class="on"' : ""}><b>#${esc(r.room)}</b>
<span>${what} · ${machines} · ${when} (${ago(r.savedAt)})</span>
<em><button type="button" class="ghost" data-act="export" title="Exportar partida (.json)">Exportar</button>
<button type="button" class="ghost${sure ? " danger" : ""}" data-act="remove">${sure ? "¿Eliminar del todo?" : "Eliminar"}</button></em></li>`;
      })
      .join("");
    if (!this.rooms.length)
      this.list.innerHTML = '<li class="none">Aún no hay salas locales: escribe un nombre y entra.</li>';
  }

  private async clicked(e: Event) {
    const el = e.target instanceof HTMLElement ? e.target : null;
    const room = el?.closest<HTMLElement>("[data-room]")?.dataset.room;
    const row = this.rooms.find((r) => r.room === room);
    if (!row) return;
    const act = el?.closest<HTMLElement>("[data-act]")?.dataset.act;
    this.note = null;
    if (act === "export") await this.exportFile(row.room);
    else if (act === "remove" && this.doomed !== row.room) this.doomed = row.room;
    else if (act === "remove") {
      await this.worlds.remove(row.room);
      this.doomed = null;
      this.rooms = await this.worlds.list();
      return this.say(`Sala local «${row.room}» eliminada.`);
    } else {
      this.doomed = null;
      this.play.pick(row.room, row.sandbox);
    }
    this.render();
  }

  private async exportFile(room: string) {
    const url = URL.createObjectURL(new Blob([await this.worlds.exportJson(room)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `estrato-${room}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  private async importFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const ask = (room: string) => confirm(`Ya hay una sala local «${room}». ¿Sustituirla por la del archivo?`);
      const room = await this.worlds.importJson(await file.text(), file.name.replace(/^estrato-/, ""), ask);
      this.rooms = await this.worlds.list();
      this.play.pick(room, this.rooms.find((r) => r.room === room)?.sandbox === true);
      this.say(`Partida importada en «${room}».`);
    } catch (e) {
      this.say(e instanceof Error ? e.message : String(e), true);
    }
  }
}
