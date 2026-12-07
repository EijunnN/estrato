import type { Game } from "../Game";

declare global {
  interface Window {
    /** Debug/automation handle (screenshot scripts, console). */
    __game?: Game;
  }
}
