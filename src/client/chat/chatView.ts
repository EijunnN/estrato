import type { ChatLine } from "../../shared/chat/chat";
import { mark } from "../i18n/dom";

/** Lines on screen (the history keeps 40; older ones scroll away). */
const SHOWN = 40;

/** One chat line as DOM, text only (`textContent`): nothing a player types is ever read as HTML. */
export function lineElement(line: ChatLine): HTMLLIElement {
  const li = document.createElement("li");
  if (line.kind === "system") {
    li.className = `sys ${line.tone ?? "event"}`;
    li.textContent = line.text;
    return li;
  }
  const who = document.createElement("b");
  who.textContent = line.from ?? "?";
  who.style.color = `hsl(${line.hue ?? 190} 92% 66%)`;
  const text = document.createElement("span");
  text.textContent = line.text;
  li.append(who, text);
  return li;
}

/**
 * The chat's DOM, R·I·G style, at the left over the life-support panel: the log (fades after a while; all of it
 * shows and scrolls while typing) and the entry line, hidden until Enter.
 */
export class ChatView {
  readonly root = document.createElement("div");
  readonly log = document.createElement("ol");
  readonly entry = document.createElement("div");
  readonly input = document.createElement("input");

  constructor(parent: HTMLElement) {
    this.root.id = "chat";
    this.log.className = "chat-log";
    this.entry.className = "chat-entry rig-frame";
    this.entry.hidden = true;
    const tag = document.createElement("span");
    tag.className = "rig-tag";
    mark(tag, "hudMore.chatTeam");
    this.input.maxLength = 200;
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    mark(this.input, "hudMore.chatPlaceholder", "placeholder");
    this.entry.append(tag, this.input);
    this.root.append(this.log, this.entry);
    parent.append(this.root);
  }

  add(line: ChatLine) {
    this.log.append(lineElement(line));
    while (this.log.children.length > SHOWN) this.log.firstElementChild?.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }

  /** Show the log (or let it fade) and the entry line. */
  set(open: boolean, faded: boolean) {
    this.root.classList.toggle("open", open);
    this.root.classList.toggle("faded", faded && !open);
    this.entry.hidden = !open;
  }

  /** Sit just above the life-support panel, whatever its height. */
  place() {
    const suit = document.getElementById("suit");
    if (!suit) return;
    this.root.style.bottom = `${Math.round(window.innerHeight - suit.getBoundingClientRect().top + 10)}px`;
  }
}
