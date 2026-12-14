import { NET } from "../../../shared/data/constants";
import { onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { byId } from "../dom";
import type { RoomRow } from "./savedRooms";

/** Polls /api/rooms: online state and player counts for the selected room, and the room list (SavedRooms). */
export class ServerStatus {
  private timer = 0;
  private request = 0;
  private readonly dot = byId("srv-dot");
  private readonly text = byId("srv-text");
  /** What the last poll found (null: nothing to say yet, or stopped), so the line follows a language change. */
  private seen: { here: number; total: number; room: string } | "down" | null = null;

  constructor(
    private readonly currentRoom: () => string,
    private readonly onRooms: (rows: RoomRow[]) => void = () => {},
  ) {
    onLocale(() => this.paint());
  }

  private paint() {
    const s = this.seen;
    if (!s) return;
    this.text.removeAttribute("data-t"); // from here on this line is written by the poll, not by the markup
    this.text.textContent =
      s === "down"
        ? t("lobbyMore.srvDown")
        : t("lobbyMore.srvOnline", { here: s.here, max: NET.MAX_PLAYERS_PER_ROOM, room: s.room, total: s.total });
  }

  async refresh() {
    const request = ++this.request;
    clearTimeout(this.timer);
    try {
      const list = (await (await fetch("/api/rooms")).json()) as RoomRow[];
      if (this.request !== request) return;
      this.onRooms(list);
      const room = this.currentRoom();
      this.dot.className = "dot ok";
      this.seen = {
        here: list.find((x) => x.room === room)?.players ?? 0,
        total: list.reduce((a, x) => a + x.players, 0),
        room,
      };
      this.paint();
    } catch {
      if (this.request !== request) return;
      this.dot.className = "dot err";
      this.seen = "down";
      this.paint();
    }
    this.timer = window.setTimeout(() => this.refresh(), 5000);
  }

  stop() {
    this.seen = null;
    this.request++;
    clearTimeout(this.timer);
  }
}
