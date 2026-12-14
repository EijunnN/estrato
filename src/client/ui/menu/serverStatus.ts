import { NET } from "../../../shared/data/constants";
import { byId } from "../dom";
import type { RoomRow } from "./savedRooms";

/** Polls /api/rooms: online state and player counts for the selected room, and the room list (SavedRooms). */
export class ServerStatus {
  private timer = 0;
  private request = 0;
  private readonly dot = byId("srv-dot");
  private readonly text = byId("srv-text");

  constructor(
    private readonly currentRoom: () => string,
    private readonly onRooms: (rows: RoomRow[]) => void = () => {},
  ) {}

  async refresh() {
    const request = ++this.request;
    clearTimeout(this.timer);
    try {
      const list = (await (await fetch("/api/rooms")).json()) as RoomRow[];
      if (this.request !== request) return;
      this.onRooms(list);
      const room = this.currentRoom();
      const here = list.find((x) => x.room === room)?.players ?? 0;
      const total = list.reduce((a, x) => a + x.players, 0);
      this.dot.className = "dot ok";
      this.text.textContent = `En línea · ${here}/${NET.MAX_PLAYERS_PER_ROOM} en #${room} · ${total} jugando`;
    } catch {
      if (this.request !== request) return;
      this.dot.className = "dot err";
      this.text.textContent = "Servidor no disponible";
    }
    this.timer = window.setTimeout(() => this.refresh(), 5000);
  }

  stop() {
    this.request++;
    clearTimeout(this.timer);
  }
}
