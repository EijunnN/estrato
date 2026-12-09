import { sanitizeRoom } from "../../../shared/util/math";
import { type Settings, saveSettings } from "../../app/settings";
import { byId } from "../dom";

const HUES = [24, 8, 45, 95, 160, 195, 220, 265, 300, 340];
const ROOM_WORDS = ["basalto", "cobalto", "ambar", "cuarzo", "nebula", "zafiro", "magma", "ion", "orbita", "aurora"];

/** "Expedición" panel: name, suit color, room selection and invite link. */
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

  constructor(
    private readonly settings: Settings,
    private readonly loadedRoom: string,
    private readonly onRoomChange: () => void,
  ) {
    this.name.value = settings.name;
    this.room.value = loadedRoom;
    this.sandbox.checked = new URLSearchParams(location.search).get("sandbox") === "1";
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

  /** Fill the room field and the free-mode box (a saved room picked from the list). */
  pick(room: string, sandbox: boolean) {
    this.room.value = room;
    this.sandbox.checked = sandbox;
    this.updateHint();
  }

  selectedRoom(): string {
    return sanitizeRoom(this.room.value);
  }

  private renderSwatches() {
    this.swatches.innerHTML = HUES.map((h) => {
      const on = h === this.settings.hue ? " on" : "";
      return `<button type="button" class="swatch${on}" data-h="${h}" style="--c:hsl(${h} 80% 48%)" aria-label="Color ${h}"></button>`;
    }).join("");
  }

  private pickHue(e: Event) {
    const h = e.target instanceof HTMLElement ? e.target.dataset.h : undefined;
    if (!h) return;
    this.settings.hue = Number(h);
    saveSettings(this.settings);
    this.renderSwatches();
  }

  private updateHint() {
    const r = this.selectedRoom();
    this.hint.textContent =
      r === this.loadedRoom
        ? "Cada sala es un mundo distinto. Comparte su enlace para jugar en cooperativo."
        : `Al entrar se generará el mundo de «${r}».`;
    this.onRoomChange();
  }

  private async copyInvite() {
    const url = `${location.origin}/?room=${encodeURIComponent(this.selectedRoom())}`;
    try {
      await navigator.clipboard.writeText(url);
      this.copy.textContent = "¡Copiado!";
      setTimeout(() => (this.copy.textContent = "Copiar enlace"), 1500);
    } catch {
      this.error.textContent = url;
    }
  }
}
