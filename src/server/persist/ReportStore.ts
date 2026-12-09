import type { Database } from "bun:sqlite";

/** What a player sends with the Reportar button (validated by http/report.ts). */
export interface ReportInput {
  kind: "bug" | "idea" | "other";
  message: string;
  player: string;
  room: string;
  /** Where and on what it happened: position, hour, browser, screen (small JSON, read by hand). */
  context: Record<string, string | number>;
}

/** A stored report, as the operators read it. */
export interface ReportRow {
  id: number;
  created_at: number;
  kind: string;
  room: string;
  player: string;
  message: string;
  context: string;
  status: string;
}

/**
 * Player reports, in the rooms database (table `reports`). Nothing in the game reads them back: they are read
 * straight from SQLite (`SELECT * FROM reports WHERE status = 'new' ORDER BY id DESC`), and `status` is there to
 * mark them by hand ('new', 'read', 'done').
 */
export class ReportStore {
  constructor(private readonly db: Database) {
    db.exec(
      `CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL,
        kind TEXT NOT NULL, room TEXT NOT NULL, player TEXT NOT NULL, message TEXT NOT NULL,
        context TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'new')`,
    );
    db.exec("CREATE INDEX IF NOT EXISTS reports_created ON reports (created_at)");
  }

  /** Store one report; returns its id. */
  add(r: ReportInput, now = Date.now()): number {
    const row = this.db
      .query(
        "INSERT INTO reports (created_at, kind, room, player, message, context) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id",
      )
      .get(now, r.kind, r.room, r.player, r.message, JSON.stringify(r.context)) as { id: number };
    return row.id;
  }

  /** How many reports arrived since `since` (ms), for the server-wide flood cap. */
  countSince(since: number): number {
    return (this.db.query("SELECT COUNT(*) AS n FROM reports WHERE created_at >= ?1").get(since) as { n: number }).n;
  }

  /** The latest reports, newest first (tests and quick checks). */
  latest(limit = 20): ReportRow[] {
    return this.db.query("SELECT * FROM reports ORDER BY id DESC LIMIT ?1").all(limit) as ReportRow[];
  }
}
