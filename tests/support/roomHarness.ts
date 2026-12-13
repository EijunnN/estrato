import { SERVER_KEYS, sha256Hex } from "../../src/server/access/serverKeys";
import type { RoomStore } from "../../src/server/persist/RoomStore";
import { Room } from "../../src/server/Room";
import type { GameSocket, Publisher, RoomOptions, SocketData } from "../../src/server/types";
import { encodeClientState, type Inventory, PlayerFlags, type ServerMsg } from "../../src/shared/net/protocol";
import type { WorldGen } from "../../src/shared/world/worldgen";

type Msg<T extends ServerMsg["t"]> = Extract<ServerMsg, { t: T }>;

/** In-memory client socket: records every JSON event it receives. */
export class FakeSocket implements GameSocket {
  data: SocketData = { room: "test", playerId: 0 };
  readonly inbox: ServerMsg[] = [];
  constructor(private readonly bus: FakeBus) {}
  send(m: string | Uint8Array) {
    if (typeof m === "string") this.inbox.push(JSON.parse(m) as ServerMsg);
  }
  subscribe(topic: string) {
    this.bus.join(topic, this);
  }
  unsubscribe(topic: string) {
    this.bus.leave(topic, this);
  }
  closed: number | null = null;
  close(code = 1000) {
    this.closed = code;
  }

  all<T extends ServerMsg["t"]>(t: T): Msg<T>[] {
    return this.inbox.filter((m): m is Msg<T> => m.t === t);
  }
  last<T extends ServerMsg["t"]>(t: T): Msg<T> | undefined {
    return this.all(t).at(-1);
  }
  inventory(): Inventory {
    return this.last("inv")?.inventory ?? {};
  }
}

/** Pub/sub stand-in for Bun's server.publish. */
export class FakeBus implements Publisher {
  private readonly topics = new Map<string, Set<FakeSocket>>();
  join(topic: string, s: FakeSocket) {
    const set = this.topics.get(topic) ?? new Set<FakeSocket>();
    set.add(s);
    this.topics.set(topic, set);
  }
  leave(topic: string, s: FakeSocket) {
    this.topics.get(topic)?.delete(s);
  }
  publish(topic: string, data: string | Uint8Array) {
    for (const s of this.topics.get(topic) ?? []) s.send(data);
  }
}

/** The operator token the harness joins `name` with, and the key it is saved under. */
export const testToken = (name: string) => `test-operator-token-${name}`;
export const testKey = (name: string) => sha256Hex(testToken(name));

/** A room plus helpers to connect players and move them around (a sandbox unless asked otherwise: all recipes known). */
export function createRoom(
  name: string,
  store: RoomStore | null = null,
  opts: Omit<RoomOptions, "keys"> = { sandbox: true },
) {
  const bus = new FakeBus();
  const room = new Room(name, bus, store, { keys: SERVER_KEYS, ...opts });
  /** Each name joins with its own operator token (as a browser would), unless `extra` says otherwise. */
  const join = (playerName: string, hue = 10, extra: object = {}) => {
    const s = new FakeSocket(bus);
    room.add(s);
    room.onText(s, JSON.stringify({ t: "hello", name: playerName, hue, token: testToken(playerName), ...extra }));
    return s;
  };
  const moveTo = (s: FakeSocket, world: WorldGen, x: number, z: number) => {
    const state = { x, y: world.height(x, z), z, yaw: 0, pitch: 0, flags: PlayerFlags.Grounded };
    room.onBinary(s, new Uint8Array(encodeClientState(state)));
  };
  const send = (s: FakeSocket, msg: object) => room.onText(s, JSON.stringify(msg));
  const leave = (s: FakeSocket) => room.remove(s);
  return { room, join, moveTo, send, leave };
}
