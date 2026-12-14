import { LOADABLE_VERSIONS, type RoomSave } from "../../server/persist/roomSave";
import { exportSave, localized, readSaveFile, saveProblem, summarize } from "../../server/persist/saveFile";
import { t } from "../../shared/i18n/t";
import { sanitizeRoom } from "../../shared/util/math";
import { LocalHost } from "./LocalHost";
import type { LocalRow, SaveDb } from "./saveDb";

/** A local room open for play: its host, and `flush` to wait until what it saved is on disk. */
export interface LocalGame {
  host: LocalHost;
  /** Save now and wait for the browser to have it. */
  save(): Promise<void>;
  /** Leave for good: save, stop the room, wait for the browser to have it. */
  close(): Promise<void>;
}

/**
 * The rooms kept on this device: list, open (a LocalHost over the saved state), delete, export to a .json file and
 * import one. Saves are the server's own RoomSave (v24, older ones still load), so worlds move between devices.
 */
export class LocalWorlds {
  constructor(
    private readonly db: SaveDb,
    private readonly now: () => number = Date.now,
  ) {}

  /** Newest first, without their state. */
  async list(): Promise<Array<Omit<LocalRow, "state">>> {
    const rows = await this.db.all();
    return rows.map(({ state: _, ...r }) => r).sort((a, b) => b.savedAt - a.savedAt || a.room.localeCompare(b.room));
  }

  async has(room: string) {
    return (await this.db.get(sanitizeRoom(room))) !== null;
  }

  /** The saved state of a room (null: none, or unreadable). */
  async load(room: string): Promise<RoomSave | null> {
    const row = await this.db.get(sanitizeRoom(room));
    if (!row) return null;
    try {
      const save = JSON.parse(row.state) as RoomSave;
      return LOADABLE_VERSIONS.includes(save?.v) ? save : null;
    } catch {
      return null;
    }
  }

  /** Open `room` to play it (`sandbox` only matters for a new one). It is kept from the first moment. */
  async open(room: string, sandbox = false): Promise<LocalGame> {
    const name = sanitizeRoom(room);
    let last: Promise<void> = Promise.resolve();
    let failed: unknown = null;
    const write = (save: RoomSave) => {
      last = this.put(name, save).catch((e) => {
        failed = e;
      });
    };
    const host = new LocalHost(name, { saved: await this.load(name), write }, sandbox);
    const flush = async () => {
      await last;
      if (failed) throw failed;
    };
    host.save();
    await flush();
    return {
      host,
      save: () => {
        host.save();
        return flush();
      },
      close: () => {
        host.close();
        return flush();
      },
    };
  }

  remove(room: string) {
    return this.db.remove(sanitizeRoom(room));
  }

  /** The room as the text of a .json file to keep or carry to another device. */
  async exportJson(room: string): Promise<string> {
    const name = sanitizeRoom(room);
    const save = await this.load(name);
    if (!save) throw new Error(t("lobbyMore.noLocalRoom", { room: name }));
    return exportSave(name, save, this.now());
  }

  /**
   * Keep the room a .json file holds (refused with the reason if it is not a loadable save, also when the room itself
   * cannot rebuild from it). Returns its name; `replace` decides when a room with that name is already here.
   */
  async importJson(text: string, fileName = "", replace: (room: string) => boolean = () => true): Promise<string> {
    const { room, save } = readSaveFile(text, fileName.replace(/\.json$/i, ""));
    const mine = localized(save);
    try {
      // A dry run: the room itself rebuilds from the save, and what it saves back must be a sound save too.
      const out: RoomSave[] = [];
      new LocalHost(room, { saved: JSON.parse(JSON.stringify(mine)), write: (s) => out.push(s) }).close();
      const problem = saveProblem(JSON.parse(JSON.stringify(out.at(-1) ?? null)));
      if (problem) throw new Error(problem);
    } catch (e) {
      throw new Error(t("lobbyMore.saveBroken", { reason: e instanceof Error ? e.message : String(e) }));
    }
    if ((await this.has(room)) && !replace(room)) throw new Error(t("lobbyMore.importCancelled"));
    await this.put(room, mine);
    return room;
  }

  private put(room: string, save: RoomSave) {
    return this.db.put({ room, savedAt: this.now(), state: JSON.stringify(save), ...summarize(save) });
  }
}
