import { onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { sanitizeRoom } from "../../../shared/util/math";
import { inviteUrl, MAX_PASS, roomKey } from "../../app/roomKeys";
import { type Settings, saveSettings } from "../../app/settings";
import { mark, translateDom } from "../../i18n/dom";
import { byId } from "../dom";

const HUES = [24, 8, 45, 95, 160, 195, 220, 265, 300, 340];
const ROOM_WORDS = ["basalto", "cobalto", "ambar", "cuarzo", "nebula", "zafiro", "magma", "ion", "orbita", "aurora"];

/** The access fields, added under "Modo libre" from here (index.html stays short). */
function accessFields(after: Element | null) {
  const row = document.createElement("label");
  row.className = "toggle net-only";
  row.innerHTML = '<input type="checkbox" id="m-private" /><span></span><bdi data-t="lobbyMore.privateRoom"></bdi>';
  translateDom(row);
  const pass = document.createElement("input");
  Object.assign(pass, { id: "m-pass", type: "password", maxLength: MAX_PASS });
  Object.assign(pass, { autocomplete: "new-password", spellcheck: false });
  mark(pass, "lobbyMore.passLabel", "aria-label");
  mark(pass, "lobbyMore.passPh", "placeholder");
  const box = document.createElement("div");
  box.className = "input-row net-only";
  box.append(pass);
  after?.after(row, box);
  return { row, box: row.querySelector("input") as HTMLInputElement, pass };
}

/**
 * "Expedición" panel: name, suit color, room selection, access and invite link. A new room can be made private
 * (off the public list) and locked with a password; a room already listed (public) or one of this browser's private
 * ones keeps its access, so the toggle hides for them. The password field opens a locked room.
 */
export class PlayPanel {
  readonly name = byId("m-name", HTMLInputElement);
  readonly room = byId("m-room", HTMLInputElement);
  readonly playButton = byId("m-play", HTMLButtonElement);
  /** "Modo libre": a new room with every recipe unlocked (`?sandbox=1` ticks it). */
  readonly sandbox = byId("m-sandbox", HTMLInputElement);
  readonly error = byId("m-error");
  private readonly swatches = byId("m-swatches");
  private readonly copy = byId("m-copy", HTMLButtonElement);
  private readonly hint = byId("m-room-hint");
  private readonly access = accessFields(this.sandbox.closest("label"));
  /** Rooms on the public list right now. */
  private listed = new Set<string>();

  constructor(
    private readonly settings: Settings,
    private readonly loadedRoom: string,
    private readonly onRoomChange: () => void,
  ) {
    this.name.value = settings.name;
    this.room.value = loadedRoom;
    this.sandbox.checked = new URLSearchParams(location.search).get("sandbox") === "1";
    this.hint.removeAttribute("data-t"); // from here on the hint follows the room field
    this.paintHint();
    onLocale(() => {
      this.renderSwatches();
      this.paintHint();
    });
    this.renderSwatches();
    this.swatches.addEventListener("click", (e) => this.pickHue(e));
    this.name.addEventListener("change", () => {
      settings.name = this.name.value.trim().slice(0, 20);
      saveSettings(settings);
    });
    byId("m-room-random").addEventListener("click", () => {
      const word = ROOM_WORDS[Math.floor(Math.random() * ROOM_WORDS.length)];
      this.room.value = `${word}-${Math.floor(Math.random() * 900 + 100)}`;
      this.updateHint();
    });
    this.room.addEventListener("input", () => this.updateHint());
    this.copy.addEventListener("click", () => this.copyInvite());
  }

  /** Fill the room field and the free-mode box (a saved room picked from the list), and its password if kept. */
  pick(room: string, sandbox: boolean) {
    this.room.value = room;
    this.sandbox.checked = sandbox;
    this.access.pass.value = roomKey(room)?.pass ?? "";
    this.updateHint();
  }

  /** The public list changed (ServerStatus). */
  setListed(rooms: Iterable<string>) {
    this.listed = new Set(rooms);
    this.updateAccess();
  }

  /** What to ask the server: a password typed here, and privacy for a new room. */
  requested(): { pass?: string; private: boolean } {
    const pass = this.access.pass.value;
    return { ...(pass ? { pass } : {}), private: !this.access.row.hidden && this.access.box.checked };
  }

  selectedRoom(): string {
    return sanitizeRoom(this.room.value);
  }

  private renderSwatches() {
    this.swatches.innerHTML = HUES.map((h) => {
      const on = h === this.settings.hue ? " on" : "";
      return `<button type="button" class="swatch${on}" aria-pressed="${!!on}" data-h="${h}" style="--c:hsl(${h} 80% 48%)" aria-label="${t("lobbyMore.swatch", { h })}"></button>`;
    }).join("");
  }

  private pickHue(e: Event) {
    const h = e.target instanceof HTMLElement ? e.target.dataset.h : undefined;
    if (!h) return;
    this.settings.hue = Number(h);
    saveSettings(this.settings);
    this.renderSwatches();
    this.swatches.querySelector<HTMLButtonElement>(".on")?.focus({ preventScroll: true });
  }

  private paintHint() {
    const r = this.selectedRoom();
    this.hint.textContent = r === this.loadedRoom ? t("lobby.roomHint") : t("lobbyMore.hintWorld", { room: r });
  }

  private updateHint() {
    this.paintHint();
    this.updateAccess();
    this.onRoomChange();
  }

  /** An existing public room or one of this browser's private ones: no "private" toggle (access never changes). */
  private updateAccess() {
    const r = this.selectedRoom();
    const fixed = this.listed.has(r) || !!roomKey(r);
    this.access.row.hidden = fixed;
    if (fixed) this.access.box.checked = false;
  }

  private async copyInvite() {
    const room = this.selectedRoom();
    const url = inviteUrl(location.origin, room, this.access.pass.value || roomKey(room)?.pass);
    try {
      await navigator.clipboard.writeText(url);
      mark(this.copy, "lobbyMore.copied");
      setTimeout(() => mark(this.copy, "lobby.copyLink"), 1500);
    } catch {
      this.error.textContent = url;
    }
  }
}
