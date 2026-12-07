import { NET } from "../../../shared/data/constants";
import { byId } from "../dom";

interface RoomStat {
  room: string;
  players: number;
}

/** Polls /api/rooms and shows online state + player counts for the selected room. */
export class ServerStatus {
  private timer = 0;
  private readonly dot = byId("srv-dot");
  private readonly text = byId("srv-text");

  constructor(private readonly currentRoom: () => string) {}

  async refresh() {
    clearTimeout(this.timer);
    try {
      const list = (await (await fetch("/api/rooms")).json()) as RoomStat[];
      const room = this.currentRoom();
      const here = list.find((x) => x.room === room)?.players ?? 0;
      const total = list.reduce((a, x) => a + x.players, 0);
      this.dot.className = "dot ok";
      this.text.textContent = `En línea · ${here}/${NET.MAX_PLAYERS_PER_ROOM} en #${room} · ${total} jugando`;
    } catch {
      this.dot.className = "dot err";
      this.text.textContent = "Servidor no disponible";
    }
    this.timer = window.setTimeout(() => this.refresh(), 5000);
  }

  stop() {
    clearTimeout(this.timer);
  }
}
