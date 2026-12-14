import type { SaveSummary } from "../../server/persist/saveFile";
import { t } from "../../shared/i18n/t";

/** A local room as kept on this device: its save as JSON text (exactly what the server keeps in SQLite). */
export interface LocalRow extends SaveSummary {
  room: string;
  savedAt: number;
  state: string;
}

/** Where local rooms are kept: the browser's IndexedDB, or memory (tests, private windows that block storage). */
export interface SaveDb {
  get(room: string): Promise<LocalRow | null>;
  put(row: LocalRow): Promise<void>;
  remove(room: string): Promise<void>;
  all(): Promise<LocalRow[]>;
}

export function memoryDb(): SaveDb {
  const rows = new Map<string, LocalRow>();
  return {
    get: async (room) => rows.get(room) ?? null,
    put: async (row) => void rows.set(row.room, { ...row }),
    remove: async (room) => void rows.delete(room),
    all: async () => [...rows.values()],
  };
}

const STORE = "rooms";

/** IndexedDB database `name`, one object store keyed by room. */
export function indexedDb(name = "estrato-local", factory: IDBFactory = indexedDB): SaveDb {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "room" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error(t("lobbyMore.idbMissing")));
    });
    return opening;
  };
  /** Run one request in its own transaction; resolves once the transaction has committed. */
  const run = async <T>(mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = make(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error ?? req.error ?? new Error(t("lobbyMore.saveFailedBrowser")));
    });
  };
  return {
    get: async (room) => ((await run("readonly", (s) => s.get(room))) as LocalRow | undefined) ?? null,
    put: async (row) => void (await run("readwrite", (s) => s.put(row))),
    remove: async (room) => void (await run("readwrite", (s) => s.delete(room))),
    all: async () => (await run("readonly", (s) => s.getAll())) as LocalRow[],
  };
}
