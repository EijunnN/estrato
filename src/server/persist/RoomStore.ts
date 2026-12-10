import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { ReportStore } from "./ReportStore";
import { LOADABLE_VERSIONS, type RoomSave } from "./roomSave";

/** Where rooms are saved (override with ESTRATO_DB; ":memory:" for tests). */
const DEFAULT_PATH = process.env.ESTRATO_DB ?? "data/estrato.sqlite";

/** A saved room as the main menu lists it. */
export interface SavedRoom {
  room: string;
  savedAt: number;
  /** Campaign phase (1–4), null in free mode or before the campaign (v1–v14). */
  phase: number | null;
  completed: boolean;
  sandbox: boolean;
  machines: number;
}

interface SavedRow {
  name: string;
  saved_at: number;
  phase: number | null;
  completed: number | null;
  sandbox: number | null;
  machines: number | null;
}

/**
 * Saved rooms in SQLite: one row per room holding its changes as JSON (the
 * world itself comes from the seed, so this stays small).
 */
export class RoomStore {
  private readonly db: Database;
  /** Player reports, in the same file (table `reports`). */
  readonly reports: ReportStore;

  constructor(path = DEFAULT_PATH) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path, { create: true });
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS rooms (name TEXT PRIMARY KEY, saved_at INTEGER NOT NULL, state TEXT NOT NULL)",
    );
    this.reports = new ReportStore(this.db);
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

  /** The most recently saved public rooms first (read with SQLite's JSON functions, without parsing whole saves). */
  list(limit = 30): SavedRoom[] {
    const rows = this.db
      .query(
        `SELECT name, saved_at, json_extract(state, '$.campaign.phase') AS phase,
          json_extract(state, '$.campaign.completed') AS completed, json_extract(state, '$.tech.sandbox') AS sandbox,
          json_array_length(state, '$.machines') AS machines
        FROM rooms WHERE json_valid(state) AND COALESCE(json_extract(state, '$.access.private'), 0) != 1 ORDER BY saved_at DESC, name LIMIT ?1`,
      )
      .all(limit) as SavedRow[];
    return rows.map((r) => ({
      room: r.name,
      savedAt: r.saved_at,
      sandbox: r.sandbox === 1,
      phase: r.sandbox === 1 ? null : r.phase,
      completed: r.completed === 1,
      machines: r.machines ?? 0,
    }));
  }

  close() {
    this.db.close();
  }
}
