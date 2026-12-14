import { CHAT, type ChatClientMsg, type ChatLine, cleanChat } from "../../shared/chat/chat";
import { TECH_BY_ID } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { ClientMsg, ServerMsg } from "../../shared/net/protocol";
import { announce } from "../presence/Outbox";
import type { ServerPlayer } from "../state/players";

export interface ChatDeps {
  broadcast(msg: ServerMsg): void;
  announce?(write: () => ServerMsg): void;
  send(p: ServerPlayer, msg: ServerMsg): void;
  /** The biome's name at (x, z), for /pos. */
  biome(x: number, z: number): string;
  /** Milliseconds, for the rate limit. */
  now(): number;
}

/**
 * The room's team chat: what players type (cleaned, 1–200 characters, at most 5 messages every 5 s each), the
 * room's own lines (someone joins or leaves, a technology unlocks, a phase launches: read from what the room
 * broadcasts, `observe`) and the commands (/pos; /help is answered on the client). The last 40 lines are kept in
 * memory and go to whoever joins (`history`, in the welcome). The room's own lines are kept as how to write them,
 * so everyone reads them in their language; what players type is never touched.
 */
type Kept = Omit<ChatLine, "text"> & { text: string | (() => string) };
const written = (line: Kept): ChatLine => ({ ...line, text: typeof line.text === "string" ? line.text : line.text() });

export class ChatSystem {
  private readonly lines: Kept[] = [];
  private readonly sent = new Map<number, number[]>();
  private readonly names = new Map<number, string>();
  private nextId = 1;

  constructor(private readonly d: ChatDeps) {}

  handles(msg: ClientMsg): msg is ChatClientMsg {
    return msg.t === "chat";
  }

  handle(p: ServerPlayer, msg: ChatClientMsg) {
    const text = cleanChat(msg.text);
    if (!text) return;
    const now = this.d.now();
    const recent = (this.sent.get(p.info.id) ?? []).filter((t) => now - t < CHAT.WINDOW_MS);
    if (recent.length >= CHAT.BURST) return this.note(p, t("room.chatFlood"));
    recent.push(now);
    this.sent.set(p.info.id, recent);
    if (!text.startsWith("/")) return this.post({ kind: "player", text, from: p.info.name, hue: p.info.hue });
    const cmd = text.split(" ")[0]?.toLowerCase();
    if (cmd === "/pos") {
      const { x, z } = p.state;
      const where = `[POS] X ${Math.round(x)} · Z ${Math.round(z)} · ${this.d.biome(x, z)}`;
      return this.post({ kind: "player", text: where, from: p.info.name, hue: p.info.hue });
    }
    if (cmd === "/help") return this.note(p, t("room.chatHelp"));
    this.note(p, t("room.chatUnknown", { cmd: cmd ?? "" }));
  }

  /** The lines a joining player gets, oldest first, in the language being read (the joiner's, in a hello). */
  history(): ChatLine[] {
    return this.lines.map(written);
  }

  /** A line from the room to everyone. */
  system(text: () => string) {
    this.post({ kind: "system", tone: "event", text });
  }

  /** Turn what the room broadcasts into chat lines: joins, leaves, technologies, launches. */
  observe(msg: ServerMsg) {
    if (msg.t === "join") {
      this.names.set(msg.player.id, msg.player.name);
      const name = msg.player.name;
      this.system(() => t("room.joined", { name }));
    } else if (msg.t === "leave") {
      const name = this.names.get(msg.id);
      this.names.delete(msg.id);
      this.sent.delete(msg.id);
      if (name) this.system(() => t("room.left", { name }));
    } else if (msg.t === "techUnlocked") {
      const { tech, by } = msg;
      const name = () => TECH_BY_ID[tech].name;
      this.system(() =>
        by ? t("room.techUnlockedBy", { tech: name(), by }) : t("room.techUnlocked", { tech: name() }),
      );
    } else if (msg.t === "phaseLaunched") {
      const { phase, by } = msg;
      this.system(() => t("room.phaseLaunched", { phase, by }));
    }
  }

  /** A line only `p` sees (not kept in the history). */
  private note(p: ServerPlayer, text: string) {
    this.d.send(p, { t: "chat", line: { id: this.nextId++, kind: "system", tone: "note", text } });
  }

  private post(body: Omit<Kept, "id">) {
    const line: Kept = { id: this.nextId++, ...body };
    this.lines.push(line);
    if (this.lines.length > CHAT.HISTORY) this.lines.splice(0, this.lines.length - CHAT.HISTORY);
    announce(this.d, () => ({ t: "chat", line: written(line) }));
  }
}
