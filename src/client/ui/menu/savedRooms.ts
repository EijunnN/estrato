import { byId } from "../dom";

/** A row of GET /api/rooms (server/http/api.ts). */
export interface RoomRow {
  room: string;
  players: number;
  online: boolean;
  saved: { savedAt: number; phase: number | null; completed: boolean; sandbox: boolean; machines: number } | null;
}

const ago = (t: number) => {
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function mode(r: RoomRow) {
  const s = r.saved;
  if (!s) return "Sin guardar";
  if (s.sandbox) return "Modo libre";
  return s.completed ? "Campaña completada" : `Fase ${s.phase ?? 1}`;
}

/**
 * "Salas guardadas" in the Expedición panel: open and saved rooms with their phase (or free mode), machines and who
 * is online; a click fills the Sala field and the free-mode box. Hidden while there are none.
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
      if (row) this.pick(row.room, row.saved?.sandbox === true);
      this.render();
    });
  }

  show(rows: RoomRow[]) {
    this.rows = rows.slice(0, 8);
    this.render();
  }

  private render() {
    this.field.hidden = this.rows.length === 0;
    const here = this.selected();
    this.list.innerHTML = this.rows
      .map((r) => {
        const s = r.saved;
        const live =
          r.players > 0 ? `<em class="live">● ${r.players} en línea</em>` : s ? `<em>${ago(s.savedAt)}</em>` : "";
        const machines = s ? ` · ${s.machines} máquina${s.machines === 1 ? "" : "s"}` : "";
        const on = r.room === here ? ' class="on"' : "";
        return `<li data-room="${esc(r.room)}"${on}><b>#${esc(r.room)}</b><span>${mode(r)}${machines}</span>${live}</li>`;
      })
      .join("");
  }
}
