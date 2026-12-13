/** Throwaway operator keys (a client with no valid token: see RoomKeys.ownerKey) start with "~" and keep nothing. */
export const isEphemeral = (key: string) => key.startsWith("~");

/** Names compare without case or surrounding spaces: "Eijun" and " eijun" are the same operator's. */
export const normalName = (name: string) => name.trim().toLowerCase();

/** Places that park a player's things by key while they are away (inventories, gear, spawns). */
type Parking = Map<string, unknown>;

/**
 * Which operator owns which name in a room (`ownerKey → current name`, saved from v20). A name belongs to the last
 * operator who joined with it, online or not, so nobody else can join under it and take their things; an operator
 * may switch to any free name and keeps everything, since it is parked under their key, not their name.
 */
export class OperatorRegistry {
  readonly names = new Map<string, string>();

  /** The key that owns `name` here, if any. */
  ownerOf(name: string): string | undefined {
    const want = normalName(name);
    for (const [key, n] of this.names) if (normalName(n) === want) return key;
    return undefined;
  }

  /** True if `key` may join as `name` (free, or already theirs). */
  mayUse(key: string, name: string): boolean {
    const owner = this.ownerOf(name);
    return owner === undefined || owner === key;
  }

  /**
   * `key` joins as `name`: record it, and if they have nothing parked yet, hand them what a save before v20 parked
   * under that name (the name is free or theirs, checked by `mayUse`). Throwaway keys keep nothing.
   */
  enter(key: string, name: string, parking: Parking[]) {
    if (isEphemeral(key)) return;
    this.names.set(key, name);
    if (parking.some((m) => m.has(key))) return;
    for (const m of parking) {
      if (!m.has(name)) continue;
      m.set(key, m.get(name));
      m.delete(name);
    }
  }

  save(): Record<string, string> {
    return Object.fromEntries(this.names);
  }

  load(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    for (const [key, name] of Object.entries(raw)) if (typeof name === "string") this.names.set(key, name);
  }
}
