import type { Settings } from "../app/settings";
import type { Audio } from "../audio/Audio";
import { loadCharacter } from "../character/characterLibrary";
import { Game } from "../Game";
import { loadItems } from "../items/itemLibrary";
import type { QualitySettings } from "../render/Quality";
import { loadStructures } from "../structures/structureLibrary";
import { byId } from "../ui/dom";
import { loadModels } from "../world/models/modelLibrary";
import { core, extra, pack } from "./library";

export { background, complete } from "./library";
export { advanced, RoomGate } from "./room";
export async function assets(all: boolean, next?: (done: number, total: number) => void) {
  const files = all ? [...core, ...extra] : core;
  const tasks = [loadModels(), loadCharacter(), loadItems(), loadStructures(), ...files.map(pack)];
  let done = 0;
  next?.(0, tasks.length);
  await Promise.all(
    tasks.map(async (task) => {
      await task;
      next?.(++done, tasks.length);
    }),
  );
}
export function firstFrame() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      performance.mark("estrato:frame");
      performance.measure("estrato:play-to-frame", "estrato:play", "estrato:frame");
    }),
  );
}
export async function start(quality: QualitySettings, audio: Audio, settings: Settings, seed: number) {
  performance.mark("estrato:engine");
  const game = new Game(byId("game", HTMLCanvasElement), quality, audio, settings);
  window.__game = game;
  await game.loadWorld(seed);
  game.start();
  document.body.classList.add("world-ready");
  performance.mark("estrato:world");
  return game;
}
