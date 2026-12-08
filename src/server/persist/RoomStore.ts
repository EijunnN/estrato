import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { LOADABLE_VERSIONS, type RoomSave } from "./roomSave";

/** Where rooms are saved (override with ESTRATO_DB; ":memory:" for tests). */
const DEFAULT_PATH = process.env.ESTRATO_DB ?? "data/estrato.sqlite";

/**
 * Saved rooms in SQLite: one row per room holding its changes as JSON (the
 * world itself comes from the seed, so this stays small).
 */
export class RoomStore {
  private readonly db: Database;

  constructor(path = DEFAULT_PATH) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path, { create: true });
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS rooms (name TEXT PRIMARY KEY, saved_at INTEGER NOT NULL, state TEXT NOT NULL)",
    );
  }

  load(name: string): RoomSave | null {
    const row = this.db.query("SELECT state FROM rooms WHERE name = ?").get(name) as { state: string } | null;
    if (!row) return null;
    try {
      const save = JSON.parse(row.state) as RoomSave;
      return LOADABLE_VERSIONS.includes(save?.v) ? save : null;
    } catch {
      return null;
    }
  }

  save(name: string, save: RoomSave) {
    this.db
      .query(
        "INSERT INTO rooms (name, saved_at, state) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET saved_at = excluded.saved_at, state = excluded.state",
      )
      .run(name, Date.now(), JSON.stringify(save));
  }

  close() {
    this.db.close();
  }
}
