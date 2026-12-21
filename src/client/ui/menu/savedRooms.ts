import { LAST_EXPANSION } from "../../../shared/campaign/expansions";
import { onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { roomKeys } from "../../app/roomKeys";
import { byId } from "../dom";

/** A row of GET /api/rooms (server/http/api.ts). */
export interface RoomRow {
  room: string;
  players: number;
  online: boolean;
  saved: { savedAt: number; phase: number | null; completed: boolean; sandbox: boolean; machines: number } | null;
  /** One of this browser's private rooms (app/roomKeys.ts): never on the public list. */
  private?: { sandbox: boolean; at: number };
}

export const ago = (at: number) => {
  const min = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (min < 1) return t("lobbyMore.agoNow");
  if (min < 60) return t("lobbyMore.agoMin", { n: min });
  const h = Math.round(min / 60);
  return h < 48 ? t("lobbyMore.agoHour", { n: h }) : t("lobbyMore.agoDay", { n: Math.round(h / 24) });
};
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function mode(r: RoomRow) {
  if (r.private) return `🔒 ${t("lobbyMore.private")}${r.private.sandbox ? ` · ${t("lobby.sandbox")}` : ""}`;
  const s = r.saved;
  if (!s) return t("lobbyMore.unsaved");
  if (s.sandbox) return t("lobby.sandbox");
  return s.completed && s.phase !== LAST_EXPANSION
    ? t("operator.sealed", { n: s.phase ?? 1 })
    : s.completed
      ? t("lobbyMore.completed")
      : t("lobbyMore.phaseN", { n: s.phase ?? 1 });
}

/**
 * "Salas guardadas" in the Expedición panel: open and saved rooms with their phase (or free mode), machines and who
 * is online, after this browser's private rooms (marked 🔒, kept locally since the server never lists them); a click
 * fills the Sala field and the free-mode box. Hidden while there are none.
 */
export class SavedRooms {
  private readonly list = byId("m-saved");
  private readonly field = byId("m-saved-field");
  private rows: RoomRow[] = [];

  constructor(
    private readonly pick: (room: string, sandbox: boolean) => void,
    private readonly selected: () => string,
  ) {
    this.list.addEventListener("click", (e) => {
      const li = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>("[data-room]") : null;
      const row = li ? this.rows.find((r) => r.room === li.dataset.room) : undefined;
      if (row) this.pick(row.room, (row.saved?.sandbox ?? row.private?.sandbox) === true);
      this.render();
    });
    onLocale(() => this.render());
  }

  show(rows: RoomRow[]) {
    const listed = new Set(rows.map((r) => r.room));
    const mine: RoomRow[] = roomKeys()
      .filter((k) => !listed.has(k.room))
      .map((k) => ({
        room: k.room,
        players: 0,
        online: false,
        saved: null,
        private: { sandbox: k.sandbox, at: k.at },
      }));
    this.rows = [...mine.slice(0, 4), ...rows].slice(0, 8);
    this.render();
  }

  private render() {
    this.field.hidden = this.rows.length === 0;
    const here = this.selected();
    this.list.innerHTML = this.rows
      .map((r) => {
        const s = r.saved;
        const live =
          r.players > 0
            ? `<em class="live">● ${t("lobbyMore.online", { n: r.players })}</em>`
            : s || r.private
              ? `<em>${ago(s?.savedAt ?? r.private?.at ?? 0)}</em>`
              : "";
        const machines = s ? ` · ${t("lobbyMore.machines", { n: s.machines })}` : "";
        const on = r.room === here ? ' class="on"' : "";
        return `<li data-room="${esc(r.room)}"${on}><b>#${esc(r.room)}</b><span>${mode(r)}${machines}</span>${live}</li>`;
      })
      .join("");
  }
}
