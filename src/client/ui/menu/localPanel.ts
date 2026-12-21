import { getLocale, onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { translateDom } from "../../i18n/dom";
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

const MARKUP = `<span class="label" data-t="lobbyMore.localRooms"></span>
<ul class="saved-rooms local-rooms" id="l-saved"></ul>
<p class="hint" id="l-hint"></p>
<div class="actions">
  <button type="button" class="ghost" id="l-import" data-t="lobbyMore.importSave"></button>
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
  private note: { text: () => string; bad: boolean } | null = null;
  /** The room whose "Eliminar" was clicked once: the next click deletes it. */
  private doomed: string | null = null;

  constructor(
    private readonly worlds: Pick<LocalWorlds, "list" | "remove" | "exportJson" | "importJson">,
    private readonly play: PlayPanel,
    start: PlayMode,
    private readonly onMode: (mode: PlayMode) => void,
  ) {
    this.mode = start;
    this.tabs.className = "segmented mode-tabs";
    this.tabs.innerHTML =
      '<button type="button" data-mode="net" data-t="lobbyMore.tabNet"></button><button type="button" data-mode="local" data-t="lobbyMore.tabLocal"></button>';
    this.panel.querySelector("header")?.append(this.tabs);
    this.field.className = "field local-only";
    this.field.innerHTML = MARKUP;
    translateDom(this.tabs);
    translateDom(this.field);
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
    onLocale(() => this.render());
    this.setMode(start);
  }

  setMode(mode: PlayMode) {
    this.mode = mode;
    localStorage.setItem(MODE_KEY, mode);
    this.panel.dataset.mode = mode;
    for (const b of this.tabs.querySelectorAll("button")) {
      b.classList.toggle("on", b.dataset.mode === mode);
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    }
    this.onMode(mode);
    if (mode === "local") void this.refresh();
  }

  async refresh() {
    try {
      this.rooms = await this.worlds.list();
      this.render();
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      this.say(() => t("lobbyMore.noStore", { reason }), true);
    }
  }

  private say(text: (() => string) | null, bad = false) {
    this.note = text === null ? null : { text, bad };
    this.render();
  }

  private render() {
    const here = this.play.selectedRoom();
    const known = this.rooms.some((r) => r.room === here);
    this.hint.classList.toggle("bad", this.note?.bad === true);
    this.hint.textContent =
      this.note?.text() ??
      (known ? t("lobbyMore.hintContinue", { room: here }) : t("lobbyMore.hintCreate", { room: here }));
    this.list.innerHTML = this.rooms
      .map((r) => {
        const what = r.sandbox
          ? t("lobby.sandbox")
          : r.completed
            ? t("lobbyMore.completed")
            : t("lobbyMore.phaseN", { n: r.phase ?? 1 });
        const machines = t("lobbyMore.machines", { n: r.machines });
        const when = new Date(r.savedAt).toLocaleDateString(getLocale(), {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const sure = this.doomed === r.room;
        return `<li data-room="${esc(r.room)}"${r.room === here ? ' class="on"' : ""}><b>#${esc(r.room)}</b>
<span>${what} · ${machines} · ${when} (${ago(r.savedAt)})</span>
<em><button type="button" class="ghost" data-act="export" title="${t("lobbyMore.exportTitle")}">${t("lobbyMore.exportSave")}</button>
<button type="button" class="ghost${sure ? " danger" : ""}" data-act="remove">${sure ? t("lobbyMore.removeSure") : t("lobbyMore.remove")}</button></em></li>`;
      })
      .join("");
    this.list.hidden = !this.rooms.length;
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
      return this.say(() => t("lobbyMore.localRemoved", { room: row.room }));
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
      const ask = (room: string) => confirm(t("lobbyMore.localReplace", { room }));
      const room = await this.worlds.importJson(await file.text(), file.name.replace(/^estrato-/, ""), ask);
      this.rooms = await this.worlds.list();
      this.play.pick(room, this.rooms.find((r) => r.room === room)?.sandbox === true);
      this.say(() => t("lobbyMore.localImported", { room }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.say(() => message, true);
    }
  }
}
