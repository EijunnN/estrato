import { CHAT_COMMANDS, type ChatLine } from "../../shared/chat/chat";
import type { NetClient } from "../net/NetClient";
import { ChatView } from "./chatView";

/** Seconds without new lines before the log fades out. */
const FADE_AFTER = 10;

export interface ChatHooks {
  /** May Enter open the chat now (playing, mouse captured, wrist menu closed)? */
  canOpen(): boolean;
  /** Capture the mouse for the game again, and whether it is. */
  lock(): void;
  locked(): boolean;
}

/** If the browser has not given the mouse back by then (ms), the game shows its pause screen as usual. */
const RELOCK_MS = 600;

/**
 * Team chat (Enter). Enter while playing opens the entry line: the game lets the mouse go (so Esc is an ordinary key
 * here and never opens the pause screen) and typing goes to the input only, never to the game's keys. Enter sends
 * and returns to the game, Esc cancels. /help is answered here; everything else goes to the server (ChatSystem),
 * which cleans it, limits the rate and answers /pos.
 */
export class ChatClient {
  readonly view: ChatView;
  isOpen = false;
  private idle = 0;
  private local = -1;

  constructor(
    private readonly net: NetClient,
    history: ChatLine[],
    private readonly hooks: ChatHooks,
    parent: HTMLElement = document.getElementById("hud") ?? document.body,
  ) {
    this.view = new ChatView(parent);
    for (const line of history) this.view.add(line);
    this.idle = history.length ? 0 : FADE_AFTER;
    this.view.set(false, !history.length);
    net.on("chat", ({ line }) => this.add(line));
    window.addEventListener("keydown", this.onKey);
    this.view.input.addEventListener("keydown", this.onType);
  }

  add(line: ChatLine) {
    this.view.add(line);
    this.idle = 0;
    this.view.set(this.isOpen, false);
    this.view.place();
  }

  /** Every frame: fade the log after a while without news (never while typing). */
  update(dt: number) {
    if (this.isOpen || this.idle >= FADE_AFTER) return;
    this.idle += dt;
    if (this.idle >= FADE_AFTER) this.view.set(false, true);
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.view.place();
    this.view.set(true, false);
    document.exitPointerLock();
    this.view.input.value = "";
    this.view.input.focus();
  }

  close(send: boolean) {
    if (!this.isOpen) return;
    const text = this.view.input.value.trim();
    this.isOpen = false;
    this.idle = 0;
    this.view.input.blur();
    this.view.set(false, false);
    if (send && text) this.say(text);
    this.hooks.lock();
    // Refused (no user gesture)? Let the game see it lost the mouse: it shows the pause screen (Game.ts).
    window.setTimeout(() => {
      if (!this.isOpen && !this.hooks.locked()) document.dispatchEvent(new Event("pointerlockchange"));
    }, RELOCK_MS);
  }

  private say(text: string) {
    if (text.toLowerCase() !== "/help") return this.net.send({ t: "chat", text });
    for (const [cmd, what] of [["Enter", "abre el chat · Esc cancela"], ...CHAT_COMMANDS])
      this.add({ id: this.local--, kind: "system", tone: "note", text: `${cmd}: ${what}` });
  }

  /** Enter while playing opens the chat (the game itself has no use for Enter). */
  private readonly onKey = (e: KeyboardEvent) => {
    if (this.isOpen || e.repeat || (e.code !== "Enter" && e.code !== "NumpadEnter") || !this.hooks.canOpen()) return;
    e.preventDefault();
    this.open();
  };

  /** Keys typed into the chat stay there (the game, the menu and Tab never see them). */
  private readonly onType = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      this.close(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      this.close(false);
    }
  };
}
