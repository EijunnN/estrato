import { LOCALES, type Locale, withLocale } from "../../shared/i18n/locale";
import type { ServerMsg } from "../../shared/net/protocol";
import type { ServerPlayer } from "../state/players";
import type { GameSocket, Publisher } from "../types";

/** How to write a message with text: run once per language, so each player reads it in their own. */
export type Write = () => ServerMsg;

/** What `announce` needs of a system's room: its per-language broadcast, or (a test rig) the plain one. */
interface Speaker {
  broadcast(msg: ServerMsg): void;
  announce?(write: Write): void;
}

/** A message with text for everyone in the room, each in their language. */
export const announce = (d: Speaker, write: Write) => (d.announce ? d.announce(write) : d.broadcast(write()));

/**
 * A message with text for one player that is not the answer to what they just asked (a tick, someone else's
 * action): written in their language. Answers need nothing: `Room.onText` runs each request in its player's.
 */
export const told = (p: ServerPlayer, write: Write): ServerMsg => withLocale(p.locale, write);

/**
 * What a room sends, in the language of whoever receives it. Each player hears the room on two topics: one for
 * what has no words (states, snapshots) and one for their language, where every message with text is published
 * once per language. An answer to one player is written in theirs (`Room.onText` runs their request in it).
 */
export class Outbox {
  constructor(
    private readonly pub: Publisher,
    readonly topic: string,
  ) {}

  private voice(locale: Locale) {
    return `${this.topic}:${locale}`;
  }

  broadcast(msg: ServerMsg) {
    this.pub.publish(this.topic, JSON.stringify(msg));
  }

  /** A message with text: published once per language, to those who read in it. */
  announce(write: Write) {
    for (const locale of LOCALES) this.pub.publish(this.voice(locale), JSON.stringify(withLocale(locale, write)));
  }

  /** Raw frames for everyone (movement snapshots). */
  publish(data: Uint8Array) {
    this.pub.publish(this.topic, data);
  }

  listen(p: ServerPlayer) {
    p.ws.data.lang = p.locale;
    p.ws.subscribe(this.topic);
    p.ws.subscribe(this.voice(p.locale));
  }

  deafen(ws: GameSocket) {
    ws.unsubscribe(this.topic);
    for (const locale of LOCALES) ws.unsubscribe(this.voice(locale));
  }

  /** A player changed language: from now on they are answered, and hear the room, in `locale`. */
  speak(p: ServerPlayer, locale: Locale) {
    p.ws.data.lang = locale; // what the server itself says to this socket (a deploy notice) follows too
    if (p.locale === locale) return;
    const listening = p.joined;
    if (listening) p.ws.unsubscribe(this.voice(p.locale));
    p.locale = locale;
    if (listening) p.ws.subscribe(this.voice(locale));
  }
}
